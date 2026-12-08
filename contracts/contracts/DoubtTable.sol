// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint8, euint16, euint64, ebool} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {HiddenHand} from "./kit/HiddenHand.sol";

/// @title DoubtTable
/// @notice Doubt (a.k.a. Cheat / Bluff / "I Doubt It") with hidden hands on FHEVM.
///         Play cards face down and claim the table rank. Anyone may call "Doubt!": the chain
///         answers only TRUTH or LIE, never the cards. The loser of a Doubt burns one segment of
///         their fuse; one hidden segment holds a spark (BOOM = eliminated). First empty hand or
///         last player standing wins. Optional confidential (ERC-7984) stakes.
/// @dev Public: seats, turn order, counts, claims, each Doubt's TRUTH/LIE + SAFE/BOOM bits.
///      Private: every card, every spark position, stakes and payouts, per-player bluff stats.
contract DoubtTable is ZamaEthereumConfig {
    // ───────────────────────────── constants ─────────────────────────────
    uint8 public constant MAX_SEATS = 5;
    uint8 public constant HAND_SIZE = 5;
    uint8 public constant MAX_PLAY = 3;
    uint8 public constant FUSE_LEN = 8;
    uint8 public constant RANKS = 4;
    uint8 public constant JOKER = 4;
    uint8 public constant MAX_EMOJI = 8;
    uint40 public constant AFK_TIMEOUT = 180;
    uint40 public constant REACT_COOLDOWN = 5;
    uint160 private constant HOUSE_BASE = uint160(0xD0B7) << 144;

    enum Phase {
        None,
        Lobby,
        Playing,
        Finished
    }

    struct Seat {
        address player;
        address session;
        bool isHouse;
        bool alive;
        uint8 burned;
        euint8 spark;
        ebool paid;
        euint64 paidAmt;
    }

    struct Table {
        address creator;
        Phase phase;
        uint8 nSeats;
        uint8 nJoined;
        uint8 aliveCount;
        uint8 turn;
        uint8 tableRank;
        uint8 winner;
        bool auditMode;
        bool revealed;
        bool openPlay;
        bool doubtPending;
        bool hasCandidate;
        uint8 lastSeat;
        uint8 lastCount;
        uint8 lastClaim;
        uint8 doubter;
        uint8 candidate;
        uint64 stake;
        uint40 lastActionAt;
        uint32 nonce;
        uint32 plays;
        ebool lastLie;
        ebool pendingLie;
        ebool pendingBoom;
        euint64 pot;
    }

    struct Stats {
        euint16 plays;
        euint16 lies;
        euint16 caught;
    }

    IERC7984 public immutable token;
    uint256 public tableCount;

    mapping(uint256 => Table) private _tables;
    mapping(uint256 => mapping(uint8 => Seat)) private _seats;
    mapping(uint256 => mapping(uint8 => euint8[])) private _hands;
    mapping(uint256 => euint8[]) private _pile;
    mapping(uint256 => euint8[]) private _dealt;
    mapping(uint256 => mapping(address => uint8)) private _seatIndex; // seat + 1, 0 = none
    mapping(uint256 => mapping(uint8 => uint40)) private _lastReact;
    mapping(address => Stats) private _stats;

    // ───────────────────────────── events ─────────────────────────────
    event TableCreated(uint256 indexed id, address indexed creator, uint8 nSeats, uint64 stake, bool auditMode);
    event Joined(uint256 indexed id, uint8 seat, address indexed player);
    event SessionSet(uint256 indexed id, uint8 seat, address session);
    event Started(uint256 indexed id, uint8 firstTurn, address[] players);
    event Played(uint256 indexed id, uint8 seat, uint8 count, uint8 claim, uint8 handLeft, bytes32 lieHandle);
    event DoubtCalled(uint256 indexed id, uint8 by, uint8 against, bytes32 lieHandle, bytes32 boomHandle);
    event DoubtResolved(uint256 indexed id, bool lie, bool boom, uint8 loser, uint8 pileSize, uint8 burned);
    event Eliminated(uint256 indexed id, uint8 seat);
    event TurnSkipped(uint256 indexed id, uint8 seat);
    event Reacted(uint256 indexed id, uint8 seat, uint8 emoji);
    event Finished(uint256 indexed id, uint8 winner, address winnerAddr);
    event AuditRevealed(uint256 indexed id, uint256 cards);

    // ───────────────────────────── errors ─────────────────────────────
    error BadSeats();
    error NotInLobby();
    error TableFull();
    error AlreadySeated();
    error NotCreator();
    error NotPlaying();
    error NotSeated();
    error NotYourTurn();
    error BadCount();
    error BadIndex();
    error BadClaim();
    error DoubtPending();
    error NoPendingDoubt();
    error NothingToDoubt();
    error CannotDoubtSelf();
    error MustAcceptOrDoubt();
    error NoCandidate();
    error NotStalled();
    error NotFinished();
    error AuditDisabled();
    error AlreadyRevealed();
    error NotOwner();
    error BadEmoji();
    error TooFast();
    error NoToken();

    constructor(address token_) {
        token = IERC7984(token_);
    }

    // ───────────────────────────── lobby ─────────────────────────────

    /// @notice Opens a table. The caller takes seat 0. `stake` = 0 means free.
    /// @dev With a stake, the caller must first `setOperator(table, until)` on the token.
    function createTable(uint8 nSeats, uint64 stake, bool auditMode) public returns (uint256 id) {
        if (nSeats < 2 || nSeats > MAX_SEATS) revert BadSeats();
        if (stake > 0 && address(token) == address(0)) revert NoToken();
        id = ++tableCount;
        Table storage t = _tables[id];
        t.creator = msg.sender;
        t.phase = Phase.Lobby;
        t.nSeats = nSeats;
        t.stake = stake;
        t.auditMode = auditMode;
        emit TableCreated(id, msg.sender, nSeats, stake, auditMode);
        _seatPlayer(id, msg.sender);
    }

    /// @notice One transaction: a free table against house players, dealt and started.
    function quickGame(uint8 nSeats) external returns (uint256 id) {
        id = createTable(nSeats, 0, true);
        _start(id);
    }

    function join(uint256 id) external {
        Table storage t = _tables[id];
        if (t.phase != Phase.Lobby) revert NotInLobby();
        if (t.nJoined >= t.nSeats) revert TableFull();
        _seatPlayer(id, msg.sender);
    }

    /// @notice Registers a browser session key that may act for the caller's seat (no wallet pop-ups).
    function setSession(uint256 id, address session) external {
        uint8 idx = _seatIndex[id][msg.sender];
        if (idx == 0) revert NotSeated();
        uint8 s = idx - 1;
        Seat storage seat = _seats[id][s];
        if (seat.player != msg.sender) revert NotOwner();
        if (session != address(0) && _seatIndex[id][session] != 0) revert AlreadySeated();
        if (seat.session != address(0)) delete _seatIndex[id][seat.session];
        seat.session = session;
        if (session != address(0)) {
            _seatIndex[id][session] = idx;
            euint8[] storage hand = _hands[id][s];
            for (uint256 i; i < hand.length; ++i) FHE.allow(hand[i], session);
            Stats storage st = _stats[msg.sender];
            if (FHE.isInitialized(st.plays)) {
                FHE.allow(st.plays, session);
                FHE.allow(st.lies, session);
                FHE.allow(st.caught, session);
            }
        }
        emit SessionSet(id, s, session);
    }

    function start(uint256 id) external {
        Table storage t = _tables[id];
        if (t.phase != Phase.Lobby) revert NotInLobby();
        if (msg.sender != t.creator) revert NotCreator();
        _start(id);
    }

    // ───────────────────────────── gameplay ─────────────────────────────

    /// @notice Plays `idxDesc.length` (1..3) cards face down, claiming they are all `claim` (= table rank).
    /// @param idxDesc hand indexes in strictly descending order.
    function play(uint256 id, uint8[] calldata idxDesc, uint8 claim) external {
        uint8 s = _actor(id);
        Table storage t = _tables[id];
        _requireActive(t);
        if (t.hasCandidate) revert MustAcceptOrDoubt();
        if (t.turn != s) revert NotYourTurn();
        _play(id, s, idxDesc, claim);
        _runHouse(id);
    }

    /// @notice A player emptied their hand; the next player accepts the claim and that player wins.
    function accept(uint256 id) external {
        uint8 s = _actor(id);
        Table storage t = _tables[id];
        _requireActive(t);
        if (!t.hasCandidate) revert NoCandidate();
        if (t.turn != s) revert NotYourTurn();
        _finish(id, t.candidate);
    }

    /// @notice "Doubt!": the chain computes, on encrypted cards, whether the last play was a lie,
    ///         and whether the loser's fuse sparks. Both bits become publicly decryptable.
    function callDoubt(uint256 id) external {
        uint8 s = _actor(id);
        Table storage t = _tables[id];
        _requireActive(t);
        if (!t.openPlay) revert NothingToDoubt();
        if (t.lastSeat == s) revert CannotDoubtSelf();
        _callDoubt(id, s);
    }

    /// @notice Settles a Doubt with the KMS-signed cleartexts. Anyone may submit: the proof is what counts.
    function resolveDoubt(uint256 id, bool lie, bool boom, bytes calldata proof) external {
        Table storage t = _tables[id];
        if (t.phase != Phase.Playing || !t.doubtPending) revert NoPendingDoubt();

        bytes32[] memory handles = new bytes32[](2);
        handles[0] = FHE.toBytes32(t.pendingLie);
        handles[1] = FHE.toBytes32(t.pendingBoom);
        FHE.checkSignatures(handles, abi.encode(lie, boom), proof);

        t.doubtPending = false;
        uint8 loser = lie ? t.lastSeat : t.doubter;
        Seat storage ls = _seats[id][loser];
        uint8 pileSize = uint8(_pile[id].length);

        if (lie) _addStat(id, t.lastSeat, 2, ebool.wrap(0));

        if (boom) {
            _eliminate(id, loser);
            delete _pile[id];
        } else {
            ls.burned += 1;
            euint8[] storage pile = _pile[id];
            euint8[] storage hand = _hands[id][loser];
            for (uint256 i; i < pile.length; ++i) {
                hand.push(pile[i]);
                if (!ls.isHouse) HiddenHand.grant(pile[i], ls.player, ls.session);
            }
            delete _pile[id];
        }
        emit DoubtResolved(id, lie, boom, loser, pileSize, ls.burned);

        if (t.hasCandidate) {
            // The doubted play was the candidate's last cards.
            if (!lie && _seats[id][t.candidate].alive) {
                _finish(id, t.candidate);
                return;
            }
            t.hasCandidate = false;
        }
        if (_checkLastStanding(id)) return;
        if (!_seats[id][t.turn].alive) t.turn = _nextAlive(id, t.turn);
        t.lastActionAt = uint40(block.timestamp);
        _runHouse(id);
    }

    /// @notice Unblocks a table whose current player is idle for longer than AFK_TIMEOUT.
    function skipStalled(uint256 id) external {
        Table storage t = _tables[id];
        _requireActive(t);
        if (block.timestamp <= uint256(t.lastActionAt) + AFK_TIMEOUT) revert NotStalled();
        uint8 s = t.turn;
        emit TurnSkipped(id, s);
        if (t.hasCandidate) {
            _finish(id, t.candidate);
            return;
        }
        uint8[] memory idx = new uint8[](1);
        idx[0] = uint8(_hands[id][s].length - 1);
        _play(id, s, idx, t.tableRank);
        _runHouse(id);
    }

    /// @notice A tiny on-chain table reaction (emoji id 0..7).
    function react(uint256 id, uint8 emoji) external {
        uint8 s = _actor(id);
        if (emoji >= MAX_EMOJI) revert BadEmoji();
        if (block.timestamp < uint256(_lastReact[id][s]) + REACT_COOLDOWN) revert TooFast();
        _lastReact[id][s] = uint40(block.timestamp);
        emit Reacted(id, s, emoji);
    }

    /// @notice After the game, makes every dealt card and every spark publicly decryptable (audit mode only).
    function revealForAudit(uint256 id) external {
        Table storage t = _tables[id];
        if (t.phase != Phase.Finished) revert NotFinished();
        if (!t.auditMode) revert AuditDisabled();
        if (t.revealed) revert AlreadyRevealed();
        t.revealed = true;
        euint8[] storage dealt = _dealt[id];
        for (uint256 i; i < dealt.length; ++i) FHE.makePubliclyDecryptable(dealt[i]);
        for (uint8 s; s < t.nSeats; ++s) FHE.makePubliclyDecryptable(_seats[id][s].spark);
        emit AuditRevealed(id, dealt.length);
    }

    // ───────────────────────────── views ─────────────────────────────

    function getTable(uint256 id) external view returns (Table memory) {
        return _tables[id];
    }

    function getSeats(uint256 id) external view returns (Seat[] memory seats) {
        uint8 n = _tables[id].nSeats;
        seats = new Seat[](n);
        for (uint8 s; s < n; ++s) seats[s] = _seats[id][s];
    }

    function handOf(uint256 id, uint8 seat) external view returns (euint8[] memory) {
        return _hands[id][seat];
    }

    function handSizes(uint256 id) external view returns (uint8[] memory sizes) {
        uint8 n = _tables[id].nSeats;
        sizes = new uint8[](n);
        for (uint8 s; s < n; ++s) sizes[s] = uint8(_hands[id][s].length);
    }

    function pileOf(uint256 id) external view returns (euint8[] memory) {
        return _pile[id];
    }

    function dealtOf(uint256 id) external view returns (euint8[] memory) {
        return _dealt[id];
    }

    /// @return seat index + 1 for `who` (player or session), 0 if not seated.
    function seatOf(uint256 id, address who) external view returns (uint8) {
        return _seatIndex[id][who];
    }

    function statsOf(address player) external view returns (euint16 plays, euint16 lies, euint16 caught) {
        Stats storage st = _stats[player];
        return (st.plays, st.lies, st.caught);
    }

    function houseAddress(uint8 seat) public pure returns (address) {
        return address(HOUSE_BASE + seat);
    }

    // ───────────────────────────── internals ─────────────────────────────

    function _seatPlayer(uint256 id, address who) private {
        if (_seatIndex[id][who] != 0) revert AlreadySeated();
        Table storage t = _tables[id];
        uint8 s = t.nJoined++;
        Seat storage seat = _seats[id][s];
        seat.player = who;
        _seatIndex[id][who] = s + 1;

        if (t.stake > 0) {
            euint64 amt = FHE.asEuint64(t.stake);
            FHE.allowTransient(amt, address(token));
            // Credit what was actually transferred: ERC-7984 moves 0 on insufficient balance.
            euint64 got = token.confidentialTransferFrom(who, address(this), amt);
            ebool paid = FHE.eq(got, t.stake);
            euint64 pot = FHE.isInitialized(t.pot) ? FHE.add(t.pot, got) : got;
            FHE.allowThis(got);
            FHE.allowThis(paid);
            FHE.allowThis(pot);
            FHE.allow(paid, who);
            FHE.allow(got, who);
            seat.paid = paid;
            seat.paidAmt = got;
            t.pot = pot;
            for (uint8 i; i <= s; ++i) FHE.allow(pot, _seats[id][i].player);
        }
        emit Joined(id, s, who);
    }

    function _start(uint256 id) private {
        Table storage t = _tables[id];
        uint8 n = t.nSeats;
        address[] memory players = new address[](n);
        for (uint8 s; s < n; ++s) {
            Seat storage seat = _seats[id][s];
            if (s >= t.nJoined) {
                seat.player = houseAddress(s);
                seat.isHouse = true;
            }
            seat.alive = true;
            euint8 spark = FHE.randEuint8(FUSE_LEN);
            FHE.allowThis(spark);
            seat.spark = spark;
            for (uint8 k; k < HAND_SIZE; ++k) {
                euint8 c = HiddenHand.drawWithJoker();
                FHE.allowThis(c);
                if (!seat.isHouse) HiddenHand.grant(c, seat.player, seat.session);
                _hands[id][s].push(c);
                _dealt[id].push(c);
            }
            players[s] = seat.player;
        }
        t.aliveCount = n;
        t.phase = Phase.Playing;
        t.turn = uint8(_rand(id) % n);
        t.lastActionAt = uint40(block.timestamp);
        emit Started(id, t.turn, players);
        _runHouse(id);
    }

    function _play(uint256 id, uint8 s, uint8[] memory idxDesc, uint8 claim) private {
        Table storage t = _tables[id];
        uint256 n = idxDesc.length;
        euint8[] storage hand = _hands[id][s];
        if (n == 0 || n > MAX_PLAY || n > hand.length) revert BadCount();
        if (claim != t.tableRank) revert BadClaim();

        ebool lie;
        for (uint256 k; k < n; ++k) {
            uint8 i = idxDesc[k];
            if (i >= hand.length || (k > 0 && i >= idxDesc[k - 1])) revert BadIndex();
            euint8 card = hand[i];
            lie = HiddenHand.accumulateLie(lie, card, claim);
            _pile[id].push(card);
            hand[i] = hand[hand.length - 1];
            hand.pop();
        }
        FHE.allowThis(lie);

        t.lastLie = lie;
        t.openPlay = true;
        t.lastSeat = s;
        t.lastCount = uint8(n);
        t.lastClaim = claim;
        t.tableRank = (t.tableRank + 1) % RANKS;
        t.plays += 1;
        if (hand.length == 0) {
            t.hasCandidate = true;
            t.candidate = s;
        }
        t.turn = _nextAlive(id, s);
        t.lastActionAt = uint40(block.timestamp);

        _addStat(id, s, 1, lie);
        emit Played(id, s, uint8(n), claim, uint8(hand.length), FHE.toBytes32(lie));
    }

    function _callDoubt(uint256 id, uint8 d) private {
        Table storage t = _tables[id];
        uint8 l = t.lastSeat;
        Seat storage sl = _seats[id][l];
        Seat storage sd = _seats[id][d];
        ebool boom = FHE.select(
            t.lastLie,
            HiddenHand.fuseBoom(sl.spark, sl.burned),
            HiddenHand.fuseBoom(sd.spark, sd.burned)
        );
        FHE.allowThis(boom);
        FHE.makePubliclyDecryptable(t.lastLie);
        FHE.makePubliclyDecryptable(boom);
        t.pendingLie = t.lastLie;
        t.pendingBoom = boom;
        t.doubtPending = true;
        t.doubter = d;
        t.openPlay = false;
        t.lastActionAt = uint40(block.timestamp);
        emit DoubtCalled(id, d, l, FHE.toBytes32(t.lastLie), FHE.toBytes32(boom));
    }

    /// @dev House seats act inside the caller's transaction until a human must act.
    ///      Policy is public and deterministic given block data; houses can't see any card either.
    function _runHouse(uint256 id) private {
        Table storage t = _tables[id];
        for (uint256 guard; guard < 3 * MAX_SEATS; ++guard) {
            if (t.phase != Phase.Playing || t.doubtPending) return;
            uint8 s = t.turn;
            if (!_seats[id][s].isHouse) return;
            uint256 r = _rand(id);
            if (t.hasCandidate) {
                if (r % 2 == 0) _callDoubt(id, s);
                else _finish(id, t.candidate);
                return;
            }
            if (t.openPlay && !_seats[id][t.lastSeat].isHouse && (t.lastCount == MAX_PLAY || r % 4 == 0)) {
                _callDoubt(id, s);
                return;
            }
            uint256 len = _hands[id][s].length;
            uint256 n = 1 + ((r >> 8) % 2);
            if (n > len) n = len;
            uint8[] memory idx = new uint8[](n);
            for (uint256 k; k < n; ++k) idx[k] = uint8(len - 1 - k);
            _play(id, s, idx, t.tableRank);
        }
    }

    function _eliminate(uint256 id, uint8 s) private {
        Table storage t = _tables[id];
        _seats[id][s].alive = false;
        t.aliveCount -= 1;
        delete _hands[id][s];
        emit Eliminated(id, s);
    }

    /// @return true if the game ended (one seat left, or no human left).
    function _checkLastStanding(uint256 id) private returns (bool) {
        Table storage t = _tables[id];
        uint8 firstAlive = type(uint8).max;
        bool humanAlive;
        for (uint8 s; s < t.nSeats; ++s) {
            Seat storage seat = _seats[id][s];
            if (!seat.alive) continue;
            if (firstAlive == type(uint8).max) firstAlive = s;
            if (!seat.isHouse) humanAlive = true;
        }
        if (t.aliveCount == 1 || !humanAlive) {
            _finish(id, firstAlive);
            return true;
        }
        return false;
    }

    function _finish(uint256 id, uint8 w) private {
        Table storage t = _tables[id];
        t.phase = Phase.Finished;
        t.winner = w;
        t.openPlay = false;
        t.hasCandidate = false;
        Seat storage ws = _seats[id][w];
        if (t.stake > 0) {
            euint64 zero = FHE.asEuint64(0);
            for (uint8 s; s < t.nJoined; ++s) {
                Seat storage seat = _seats[id][s];
                euint64 amt;
                if (s == w) amt = FHE.select(ws.paid, t.pot, zero);
                else if (ws.isHouse) amt = seat.paidAmt;
                else amt = FHE.select(ws.paid, zero, seat.paidAmt);
                FHE.allowTransient(amt, address(token));
                token.confidentialTransfer(seat.player, amt);
            }
        }
        emit Finished(id, w, ws.player);
    }

    /// @param kind 1 = play (adds lie bit), 2 = caught lying
    function _addStat(uint256 id, uint8 s, uint8 kind, ebool lie) private {
        Seat storage seat = _seats[id][s];
        if (seat.isHouse) return;
        Stats storage st = _stats[seat.player];
        if (!FHE.isInitialized(st.plays)) {
            st.plays = FHE.asEuint16(0);
            st.lies = FHE.asEuint16(0);
            st.caught = FHE.asEuint16(0);
        }
        if (kind == 1) {
            st.plays = FHE.add(st.plays, uint16(1));
            st.lies = FHE.add(st.lies, FHE.select(lie, FHE.asEuint16(1), FHE.asEuint16(0)));
        } else {
            st.caught = FHE.add(st.caught, uint16(1));
        }
        _allowStats(st, seat.player, seat.session);
    }

    function _allowStats(Stats storage st, address player, address session) private {
        FHE.allowThis(st.plays);
        FHE.allowThis(st.lies);
        FHE.allowThis(st.caught);
        FHE.allow(st.plays, player);
        FHE.allow(st.lies, player);
        FHE.allow(st.caught, player);
        if (session != address(0)) {
            FHE.allow(st.plays, session);
            FHE.allow(st.lies, session);
            FHE.allow(st.caught, session);
        }
    }

    function _actor(uint256 id) private view returns (uint8 s) {
        uint8 idx = _seatIndex[id][msg.sender];
        if (idx == 0) revert NotSeated();
        s = idx - 1;
        if (_tables[id].phase == Phase.Playing && !_seats[id][s].alive) revert NotSeated();
    }

    function _requireActive(Table storage t) private view {
        if (t.phase != Phase.Playing) revert NotPlaying();
        if (t.doubtPending) revert DoubtPending();
    }

    function _nextAlive(uint256 id, uint8 s) private view returns (uint8) {
        uint8 n = _tables[id].nSeats;
        for (uint8 k = 1; k <= n; ++k) {
            uint8 j = (s + k) % n;
            if (_seats[id][j].alive) return j;
        }
        return s;
    }

    function _rand(uint256 id) private returns (uint256) {
        Table storage t = _tables[id];
        t.nonce += 1;
        return uint256(keccak256(abi.encode(block.prevrandao, block.timestamp, id, t.nonce)));
    }
}
