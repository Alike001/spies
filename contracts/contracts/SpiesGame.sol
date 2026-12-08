// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint8, euint64, ebool, externalEuint8, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {Arbiter} from "./kit/Arbiter.sol";

/// @title Spies: the war game where every piece is a secret
/// @notice Two armies of 21 face-down pieces on a 9x8 board. Positions are public; ranks are encrypted.
///         When pieces meet, this contract is the referee: it compares the encrypted ranks with FHE and
///         publishes only the verdict (who falls / flag captured). Nobody ever sees a rank: not the
///         opponent, not a server, not the authors.
/// @dev Public: positions, moves, battle verdicts, flag-run claim results, game outcome.
///      Private: every rank (until the optional post-game audit reveal), sponsor prize amount.
contract SpiesGame is ZamaEthereumConfig {
    // ───────────────────────────── constants ─────────────────────────────
    uint8 public constant COLS = 9;
    uint8 public constant ROWS = 8;
    uint8 public constant SQUARES = 72;
    uint8 public constant ARMY = 21;
    uint8 public constant PIECES = 42;
    uint40 public constant TIMEOUT = 600;
    uint8 private constant NO_SIDE = 2;

    address public constant BOT = address(0xB07);

    enum Phase {
        None,
        Lobby,
        Setup,
        Playing,
        Finished
    }

    enum WinReason {
        None,
        FlagCaptured,
        FlagLost,
        FlagRun,
        Resign,
        Timeout,
        NoMoves
    }

    struct Piece {
        uint8 square;
        bool alive;
        euint8 rank;
    }

    struct Game {
        address[2] players;
        address[2] sessions;
        bool vsBot;
        Phase phase;
        uint8 turn;
        uint8 winner;
        WinReason reason;
        bool[2] sealed_;
        bool[2] proven;
        ebool[2] armyOk;
        uint40 lastActionAt;
        uint32 nonce;
        uint16 moves;
        // pending battle
        bool battlePending;
        uint8 attacker;
        uint8 defender;
        euint8 verdict;
        // pending flag-run claim
        bool claimPending;
        uint8 claimPiece;
        ebool claimIsFlag;
        // sponsored prize (third-party funded, never the players)
        address sponsor;
        euint64 prize;
        bool revealed;
    }

    IERC7984 public immutable token;
    uint256 public gameCount;

    mapping(uint256 => Game) private _games;
    mapping(uint256 => Piece[42]) private _pieces;
    mapping(uint256 => uint8[72]) private _board; // piece index + 1, 0 = empty

    // ───────────────────────────── events ─────────────────────────────
    event GameCreated(uint256 indexed id, address indexed creator, bool vsBot);
    event Joined(uint256 indexed id, address indexed player);
    event SessionSet(uint256 indexed id, uint8 side, address session);
    event ArmySealed(uint256 indexed id, uint8 side, uint8[] squares, bytes32 legalHandle);
    event ArmyProven(uint256 indexed id, uint8 side, bool legal);
    event Started(uint256 indexed id);
    event Moved(uint256 indexed id, uint8 side, uint8 piece, uint8 from, uint8 to);
    event BattleStarted(uint256 indexed id, uint8 attacker, uint8 defender, bytes32 verdictHandle);
    event BattleResolved(uint256 indexed id, uint8 attacker, uint8 defender, uint8 verdict);
    event FlagRunClaimed(uint256 indexed id, uint8 side, uint8 piece, bytes32 handle);
    event FlagRunResolved(uint256 indexed id, uint8 side, uint8 piece, bool isFlag);
    event PrizeSponsored(uint256 indexed id, address indexed sponsor);
    event Finished(uint256 indexed id, uint8 winnerSide, address winner, WinReason reason);
    event AuditRevealed(uint256 indexed id);

    // ───────────────────────────── errors ─────────────────────────────
    error BadPhase();
    error NotPlayer();
    error NotOwner();
    error AlreadySealed();
    error BadArmy();
    error BadSquare();
    error NotSealed();
    error NotYourTurn();
    error Pending();
    error NothingPending();
    error NotYourPiece();
    error PieceDead();
    error BadMove();
    error NotFarRow();
    error EnemyAdjacent();
    error NotTimedOut();
    error AlreadyRevealed();
    error NoToken();
    error PrizeTaken();
    error PlayersCannotSponsor();

    constructor(address token_) {
        token = IERC7984(token_);
    }

    // ───────────────────────────── lobby ─────────────────────────────

    /// @notice Creates a game. With `vsBot`, the computer army is generated from FHE randomness at once.
    function createGame(bool vsBot) external returns (uint256 id) {
        id = ++gameCount;
        Game storage g = _games[id];
        g.players[0] = msg.sender;
        g.winner = NO_SIDE;
        g.lastActionAt = uint40(block.timestamp);
        emit GameCreated(id, msg.sender, vsBot);
        if (vsBot) {
            g.vsBot = true;
            g.players[1] = BOT;
            g.phase = Phase.Setup;
            _botArmy(id);
        } else {
            g.phase = Phase.Lobby;
        }
    }

    function join(uint256 id) external {
        Game storage g = _games[id];
        if (g.phase != Phase.Lobby) revert BadPhase();
        if (msg.sender == g.players[0] || msg.sender == g.sessions[0]) revert NotPlayer();
        g.players[1] = msg.sender;
        g.phase = Phase.Setup;
        g.lastActionAt = uint40(block.timestamp);
        emit Joined(id, msg.sender);
    }

    /// @notice Lets a browser session key act for the caller's side (no wallet pop-ups during play).
    function setSession(uint256 id, address session) external {
        Game storage g = _games[id];
        uint8 side;
        if (msg.sender == g.players[0]) side = 0;
        else if (msg.sender == g.players[1] && !g.vsBot) side = 1;
        else revert NotOwner();
        if (session == g.players[0] || session == g.players[1]) revert NotPlayer();
        g.sessions[side] = session;
        if (session != address(0) && g.sealed_[side]) {
            for (uint8 p = side * ARMY; p < side * ARMY + ARMY; ++p) FHE.allow(_pieces[id][p].rank, session);
        }
        emit SessionSet(id, side, session);
    }

    // ───────────────────────────── setup ─────────────────────────────

    /// @notice Places your 21 pieces (public squares) with encrypted ranks, and starts the Army Proof.
    /// @param squares board squares in your 3 home rows, distinct, one per piece
    /// @param ranks client-encrypted ranks (0..14), same order as `squares`
    function sealArmy(
        uint256 id,
        uint8[] calldata squares,
        externalEuint8[] calldata ranks,
        bytes calldata proof
    ) external {
        Game storage g = _games[id];
        if (g.phase != Phase.Setup) revert BadPhase();
        uint8 side = _sideOf(g, msg.sender);
        if (g.sealed_[side]) revert AlreadySealed();
        if (squares.length != ARMY || ranks.length != ARMY) revert BadArmy();

        euint8[] memory clamped = new euint8[](ARMY);
        address owner = g.players[side];
        address session = g.sessions[side];
        for (uint8 i; i < ARMY; ++i) {
            uint8 sq = squares[i];
            if (!_inHomeRows(side, sq) || _board[id][sq] != 0) revert BadSquare();
            euint8 r = Arbiter.clamp(FHE.fromExternal(ranks[i], proof));
            FHE.allowThis(r);
            FHE.allow(r, owner);
            if (session != address(0)) FHE.allow(r, session);
            uint8 p = side * ARMY + i;
            _pieces[id][p] = Piece({square: sq, alive: true, rank: r});
            _board[id][sq] = p + 1;
            clamped[i] = r;
        }
        ebool ok = Arbiter.armyLegal(clamped);
        FHE.allowThis(ok);
        FHE.makePubliclyDecryptable(ok);
        g.armyOk[side] = ok;
        g.sealed_[side] = true;
        g.lastActionAt = uint40(block.timestamp);
        emit ArmySealed(id, side, squares, FHE.toBytes32(ok));
    }

    /// @notice Settles an Army Proof with the KMS-signed result. An illegal army is cleared and must be resealed.
    function proveArmy(uint256 id, uint8 side, bool legal, bytes calldata proof) external {
        Game storage g = _games[id];
        if (g.phase != Phase.Setup || side > 1) revert BadPhase();
        if (!g.sealed_[side] || g.proven[side]) revert NotSealed();
        bytes32[] memory h = new bytes32[](1);
        h[0] = FHE.toBytes32(g.armyOk[side]);
        FHE.checkSignatures(h, abi.encode(legal), proof);

        if (legal) {
            g.proven[side] = true;
        } else {
            for (uint8 p = side * ARMY; p < side * ARMY + ARMY; ++p) {
                delete _board[id][_pieces[id][p].square];
                delete _pieces[id][p];
            }
            g.sealed_[side] = false;
        }
        emit ArmyProven(id, side, legal);
        if (g.proven[0] && g.proven[1]) {
            g.phase = Phase.Playing;
            g.turn = 0;
            g.lastActionAt = uint40(block.timestamp);
            emit Started(id);
        }
    }

    // ───────────────────────────── play ─────────────────────────────

    /// @notice Moves one of your pieces one square orthogonally. Moving onto an enemy starts a battle.
    function move(uint256 id, uint8 piece, uint8 to) external {
        Game storage g = _games[id];
        uint8 side = _requireTurn(g);
        if (piece / ARMY != side) revert NotYourPiece();
        _move(id, side, piece, to);
        _botTurn(id);
    }

    /// @notice Settles a battle with the KMS-signed verdict. Anyone may submit: the proof is what counts.
    function resolveBattle(uint256 id, uint8 verdict, bytes calldata proof) external {
        Game storage g = _games[id];
        if (g.phase != Phase.Playing || !g.battlePending) revert NothingPending();
        bytes32[] memory h = new bytes32[](1);
        h[0] = FHE.toBytes32(g.verdict);
        FHE.checkSignatures(h, abi.encode(verdict), proof);
        g.battlePending = false;

        uint8 a = g.attacker;
        uint8 d = g.defender;
        uint8 aSide = a / ARMY;
        Piece storage pa = _pieces[id][a];
        Piece storage pd = _pieces[id][d];
        uint8 from = pa.square;
        uint8 to = pd.square;
        emit BattleResolved(id, a, d, verdict);

        if (verdict == Arbiter.ATTACKER_WINS || verdict == Arbiter.FLAG_CAPTURED) {
            pd.alive = false;
            _board[id][from] = 0;
            _board[id][to] = a + 1;
            pa.square = to;
        } else if (verdict == Arbiter.DEFENDER_WINS || verdict == Arbiter.ATTACKER_FLAG_LOST) {
            pa.alive = false;
            _board[id][from] = 0;
        } else {
            pa.alive = false;
            pd.alive = false;
            _board[id][from] = 0;
            _board[id][to] = 0;
        }

        if (verdict == Arbiter.FLAG_CAPTURED) return _finish(id, aSide, WinReason.FlagCaptured);
        if (verdict == Arbiter.ATTACKER_FLAG_LOST) return _finish(id, 1 - aSide, WinReason.FlagLost);
        _endTurn(g);
        _botTurn(id);
    }

    /// @notice Claims a Flag run: `piece` stands on the enemy's back row with no enemy beside it.
    ///         The chain reveals only whether that piece is the Flag. A wrong claim costs your turn.
    function claimFlagRun(uint256 id, uint8 piece) external {
        Game storage g = _games[id];
        uint8 side = _requireTurn(g);
        if (piece / ARMY != side) revert NotYourPiece();
        Piece storage p = _pieces[id][piece];
        if (!p.alive) revert PieceDead();
        uint8 row = p.square / COLS;
        if (row != (side == 0 ? ROWS - 1 : 0)) revert NotFarRow();
        if (_enemyAdjacent(id, side, p.square)) revert EnemyAdjacent();
        ebool f = Arbiter.isFlag(p.rank);
        FHE.allowThis(f);
        FHE.makePubliclyDecryptable(f);
        g.claimPending = true;
        g.claimPiece = piece;
        g.claimIsFlag = f;
        g.lastActionAt = uint40(block.timestamp);
        emit FlagRunClaimed(id, side, piece, FHE.toBytes32(f));
    }

    function resolveFlagRun(uint256 id, bool isFlag_, bytes calldata proof) external {
        Game storage g = _games[id];
        if (g.phase != Phase.Playing || !g.claimPending) revert NothingPending();
        bytes32[] memory h = new bytes32[](1);
        h[0] = FHE.toBytes32(g.claimIsFlag);
        FHE.checkSignatures(h, abi.encode(isFlag_), proof);
        g.claimPending = false;
        uint8 side = g.claimPiece / ARMY;
        emit FlagRunResolved(id, side, g.claimPiece, isFlag_);
        if (isFlag_) return _finish(id, side, WinReason.FlagRun);
        _endTurn(g);
        _botTurn(id);
    }

    function resign(uint256 id) external {
        Game storage g = _games[id];
        if (g.phase != Phase.Setup && g.phase != Phase.Playing) revert BadPhase();
        uint8 side = _sideOf(g, msg.sender);
        _finish(id, 1 - side, WinReason.Resign);
    }

    /// @notice Wins the game if the opponent has stalled for longer than TIMEOUT
    ///         (in Setup: hasn't sealed/proven; in Playing: it's their turn).
    function claimTimeout(uint256 id) external {
        Game storage g = _games[id];
        uint8 side = _sideOf(g, msg.sender);
        if (block.timestamp <= uint256(g.lastActionAt) + TIMEOUT) revert NotTimedOut();
        if (g.phase == Phase.Setup) {
            if (!g.proven[side] || g.proven[1 - side]) revert NotTimedOut();
        } else if (g.phase == Phase.Playing) {
            if (g.battlePending || g.claimPending || g.turn == side) revert NotTimedOut();
        } else {
            revert BadPhase();
        }
        _finish(id, side, WinReason.Timeout);
    }

    // ───────────────────────────── sponsor & audit ─────────────────────────────

    /// @notice A third party (never a player) funds a confidential cUSDT prize for the winner.
    ///         Players never pay anything. If the computer wins, the prize returns to the sponsor.
    /// @dev The sponsor must first `setOperator(this, until)` on the token.
    function sponsorPrize(uint256 id, externalEuint64 amount, bytes calldata proof) external {
        if (address(token) == address(0)) revert NoToken();
        Game storage g = _games[id];
        if (g.phase == Phase.None || g.phase == Phase.Finished) revert BadPhase();
        if (g.sponsor != address(0)) revert PrizeTaken();
        if (msg.sender == g.players[0] || msg.sender == g.players[1]) revert PlayersCannotSponsor();
        euint64 amt = FHE.fromExternal(amount, proof);
        FHE.allowTransient(amt, address(token));
        euint64 got = token.confidentialTransferFrom(msg.sender, address(this), amt);
        FHE.allowThis(got);
        FHE.allow(got, msg.sender);
        g.sponsor = msg.sender;
        g.prize = got;
        emit PrizeSponsored(id, msg.sender);
    }

    /// @notice After the game, makes all 42 ranks publicly decryptable so anyone can re-check every verdict.
    function revealForAudit(uint256 id) external {
        Game storage g = _games[id];
        if (g.phase != Phase.Finished) revert BadPhase();
        if (g.revealed) revert AlreadyRevealed();
        g.revealed = true;
        for (uint8 p; p < PIECES; ++p) {
            euint8 r = _pieces[id][p].rank;
            if (FHE.isInitialized(r)) FHE.makePubliclyDecryptable(r);
        }
        emit AuditRevealed(id);
    }

    // ───────────────────────────── views ─────────────────────────────

    function getGame(uint256 id) external view returns (Game memory) {
        return _games[id];
    }

    function getPieces(uint256 id) external view returns (Piece[42] memory) {
        return _pieces[id];
    }

    function getBoard(uint256 id) external view returns (uint8[72] memory) {
        return _board[id];
    }

    // ───────────────────────────── internals ─────────────────────────────

    function _move(uint256 id, uint8 side, uint8 piece, uint8 to) private {
        Game storage g = _games[id];
        Piece storage p = _pieces[id][piece];
        if (!p.alive) revert PieceDead();
        uint8 from = p.square;
        if (to >= SQUARES || !_adjacent(from, to)) revert BadMove();
        uint8 occ = _board[id][to];
        g.moves += 1;
        g.lastActionAt = uint40(block.timestamp);
        if (occ == 0) {
            _board[id][from] = 0;
            _board[id][to] = piece + 1;
            p.square = to;
            emit Moved(id, side, piece, from, to);
            _endTurn(g);
            return;
        }
        uint8 target = occ - 1;
        if (target / ARMY == side) revert BadMove();
        euint8 v = Arbiter.battle(p.rank, _pieces[id][target].rank);
        FHE.allowThis(v);
        FHE.makePubliclyDecryptable(v);
        g.battlePending = true;
        g.attacker = piece;
        g.defender = target;
        g.verdict = v;
        emit Moved(id, side, piece, from, to);
        emit BattleStarted(id, piece, target, FHE.toBytes32(v));
    }

    function _endTurn(Game storage g) private {
        g.turn = 1 - g.turn;
        g.lastActionAt = uint40(block.timestamp);
    }

    /// @dev The computer moves inside the human's transaction. It cannot see its own ranks either:
    ///      it advances a random piece, preferring forward moves. Public, simple policy.
    function _botTurn(uint256 id) private {
        Game storage g = _games[id];
        if (!g.vsBot || g.phase != Phase.Playing || g.turn != 1 || g.battlePending || g.claimPending) return;
        uint256 r = _rand(id);
        uint8 start = uint8(r % ARMY);
        int8[4] memory dirs = [-int8(COLS), int8(-1), int8(1), int8(COLS)]; // forward for the bot = row - 1
        if ((r >> 8) % 2 == 1) (dirs[1], dirs[2]) = (dirs[2], dirs[1]);
        for (uint8 k; k < ARMY; ++k) {
            uint8 piece = ARMY + ((start + k) % ARMY);
            Piece storage p = _pieces[id][piece];
            if (!p.alive) continue;
            for (uint8 d; d < 4; ++d) {
                int16 t = int16(uint16(p.square)) + dirs[d];
                if (t < 0 || t >= int16(uint16(SQUARES))) continue;
                uint8 to = uint8(uint16(t));
                if (!_adjacent(p.square, to)) continue;
                uint8 occ = _board[id][to];
                if (occ != 0 && (occ - 1) / ARMY == 1) continue;
                _move(id, 1, piece, to);
                return;
            }
        }
        _finish(id, 0, WinReason.NoMoves);
    }

    /// @dev Computer army: fixed squares, ranks chosen from 8 rotations of a legal base arrangement by an
    ///      encrypted random index. Each square can hold any of 8 different ranks; nobody learns which.
    function _botArmy(uint256 id) private {
        Game storage g = _games[id];
        uint8[21] memory base = [2, 1, 3, 0, 2, 5, 1, 4, 2, 9, 12, 6, 14, 2, 10, 7, 13, 2, 8, 11, 2];
        uint8[8] memory shift = [0, 3, 5, 8, 11, 13, 16, 19];

        euint8 rnd = FHE.randEuint8(8);
        ebool b0 = FHE.ne(FHE.and(rnd, uint8(1)), uint8(0));
        ebool b1 = FHE.ne(FHE.and(rnd, uint8(2)), uint8(0));
        ebool b2 = FHE.ne(FHE.and(rnd, uint8(4)), uint8(0));

        euint8[15] memory k;
        for (uint8 v; v < 15; ++v) k[v] = FHE.asEuint8(v);

        for (uint8 i; i < ARMY; ++i) {
            // squares: row 7 (63..71), row 6 (54..62), row 5 centre (48..50)
            uint8 sq = i < 9 ? 63 + i : (i < 18 ? 54 + (i - 9) : 48 + (i - 18));
            euint8[8] memory c;
            for (uint8 t; t < 8; ++t) c[t] = k[base[(i + shift[t]) % ARMY]];
            euint8 r = FHE.select(
                b2,
                FHE.select(b1, FHE.select(b0, c[7], c[6]), FHE.select(b0, c[5], c[4])),
                FHE.select(b1, FHE.select(b0, c[3], c[2]), FHE.select(b0, c[1], c[0]))
            );
            FHE.allowThis(r);
            uint8 p = ARMY + i;
            _pieces[id][p] = Piece({square: sq, alive: true, rank: r});
            _board[id][sq] = p + 1;
        }
        g.sealed_[1] = true;
        g.proven[1] = true;
    }

    function _finish(uint256 id, uint8 side, WinReason reason) private {
        Game storage g = _games[id];
        g.phase = Phase.Finished;
        g.winner = side;
        g.reason = reason;
        g.battlePending = false;
        g.claimPending = false;
        address w = g.players[side];
        if (g.sponsor != address(0)) {
            address to = (g.vsBot && side == 1) ? g.sponsor : w;
            FHE.allowTransient(g.prize, address(token));
            euint64 sent = token.confidentialTransfer(to, g.prize);
            FHE.allowThis(sent);
            FHE.allow(sent, to);
        }
        emit Finished(id, side, w, reason);
    }

    function _requireTurn(Game storage g) private view returns (uint8 side) {
        if (g.phase != Phase.Playing) revert BadPhase();
        if (g.battlePending || g.claimPending) revert Pending();
        side = _sideOf(g, msg.sender);
        if (g.turn != side) revert NotYourTurn();
    }

    function _sideOf(Game storage g, address who) private view returns (uint8) {
        if (who == g.players[0] || (who == g.sessions[0] && who != address(0))) return 0;
        if (!g.vsBot && (who == g.players[1] || (who == g.sessions[1] && who != address(0)))) return 1;
        revert NotPlayer();
    }

    function _inHomeRows(uint8 side, uint8 sq) private pure returns (bool) {
        if (sq >= SQUARES) return false;
        uint8 row = sq / COLS;
        return side == 0 ? row < 3 : row >= ROWS - 3;
    }

    function _adjacent(uint8 a, uint8 b) private pure returns (bool) {
        if (b >= SQUARES) return false;
        uint8 ar = a / COLS;
        uint8 ac = a % COLS;
        uint8 br = b / COLS;
        uint8 bc = b % COLS;
        return (ar == br && (ac + 1 == bc || bc + 1 == ac)) || (ac == bc && (ar + 1 == br || br + 1 == ar));
    }

    function _enemyAdjacent(uint256 id, uint8 side, uint8 sq) private view returns (bool) {
        uint8 r = sq / COLS;
        uint8 c = sq % COLS;
        uint8[4] memory n;
        uint8 cnt;
        if (r > 0) n[cnt++] = sq - COLS;
        if (r < ROWS - 1) n[cnt++] = sq + COLS;
        if (c > 0) n[cnt++] = sq - 1;
        if (c < COLS - 1) n[cnt++] = sq + 1;
        for (uint8 i; i < cnt; ++i) {
            uint8 occ = _board[id][n[i]];
            if (occ != 0 && (occ - 1) / ARMY != side) return true;
        }
        return false;
    }

    function _rand(uint256 id) private returns (uint256) {
        Game storage g = _games[id];
        g.nonce += 1;
        return uint256(keccak256(abi.encode(block.prevrandao, block.timestamp, id, g.nonce)));
    }
}
