import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm, network } from "hardhat";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";
import {
  deploy, create, seal, prove, startedPvp, resolveBattle, battleVerdict, events, canDecrypt, hcu,
  LEGAL, SIDE0, SIDE1, PHASE, V, sq,
} from "./helpers";

const HCU_GLOBAL = 20_000_000;
const HCU_DEPTH = 5_000_000;

describe("SpiesGame", function () {
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner, carol: HardhatEthersSigner, sess: HardhatEthersSigner;
  let game: any, addr: string;

  before(async function () {
    if (!fhevm.isMock) this.skip();
    [, alice, bob, carol, sess] = await ethers.getSigners();
  });
  beforeEach(async () => ({ game, addr } = await deploy()));

  // index helpers: side-0 piece i stands on SIDE0[i]; side-1 piece 21+i on SIDE1[i]
  const p0 = (square: number) => SIDE0.indexOf(square);
  const p1 = (square: number) => 21 + SIDE1.indexOf(square);

  describe("lobby & Army Proof", () => {
    it("creates a PvP game, a second player joins, the creator cannot join twice", async () => {
      const { id } = await create(game, alice, false);
      expect((await game.getGame(id)).phase).to.eq(PHASE.Lobby);
      await expect(game.connect(alice).join(id)).to.be.revertedWithCustomError(game, "NotPlayer");
      await (await game.connect(bob).join(id)).wait();
      const g = await game.getGame(id);
      expect(g.phase).to.eq(PHASE.Setup);
      expect(g.players[1]).to.eq(bob.address);
    });

    it("a legal secret army passes the Army Proof within HCU limits; both proven starts the game", async () => {
      const { id } = await create(game, alice, false);
      await (await game.connect(bob).join(id)).wait();
      const rc = await seal(game, addr, id, alice, SIDE0, [...LEGAL].reverse());
      const h = hcu(rc);
      console.log(`      sealArmy HCU global=${h.global} depth=${h.depth}`);
      expect(h.global).to.be.lte(HCU_GLOBAL);
      expect(h.depth).to.be.lte(HCU_DEPTH);
      expect((await prove(game, id, 0, alice)).legal).to.eq(true);
      await seal(game, addr, id, bob, SIDE1, LEGAL);
      const { rc: rc2 } = await prove(game, id, 1, carol); // anyone may submit the proof
      expect(events(rc2, game, "Started").length).to.eq(1);
      expect((await game.getGame(id)).phase).to.eq(PHASE.Playing);
    });

    it("an illegal army is rejected, cleared from the board, and can be resealed", async () => {
      const { id } = await create(game, alice, false);
      await (await game.connect(bob).join(id)).wait();
      const cheat = [...LEGAL];
      cheat[3] = 14; // private -> extra 5-star general
      await seal(game, addr, id, alice, SIDE0, cheat);
      expect((await prove(game, id, 0, alice)).legal).to.eq(false);
      expect((await game.getBoard(id))[SIDE0[0]]).to.eq(0n);
      await seal(game, addr, id, alice, SIDE0, LEGAL);
      expect((await prove(game, id, 0, alice)).legal).to.eq(true);
    });

    it("rejects squares outside the home rows, duplicates, wrong sizes and double sealing", async () => {
      const { id } = await create(game, alice, false);
      await (await game.connect(bob).join(id)).wait();
      const bad = [...SIDE0];
      bad[0] = sq(3, 0);
      await expect(seal(game, addr, id, alice, bad, LEGAL)).to.be.revertedWithCustomError(game, "BadSquare");
      const dup = [...SIDE0];
      dup[1] = dup[0];
      await expect(seal(game, addr, id, alice, dup, LEGAL)).to.be.revertedWithCustomError(game, "BadSquare");
      await expect(seal(game, addr, id, bob, SIDE0, LEGAL)).to.be.revertedWithCustomError(game, "BadSquare");
      await seal(game, addr, id, alice, SIDE0, LEGAL);
      await expect(seal(game, addr, id, alice, SIDE0, LEGAL)).to.be.revertedWithCustomError(game, "AlreadySealed");
      await expect(seal(game, addr, id, carol, SIDE1, LEGAL)).to.be.revertedWithCustomError(game, "NotPlayer");
    });

    it("a forged Army Proof result is rejected", async () => {
      const { id } = await create(game, alice, false);
      await (await game.connect(bob).join(id)).wait();
      const cheat = [...LEGAL];
      cheat[3] = 14;
      await seal(game, addr, id, alice, SIDE0, cheat);
      const h = (await game.getGame(id)).armyOk[0];
      const r = await fhevm.publicDecrypt([h]);
      await expect(game.proveArmy(id, 0, true, r.decryptionProof)).to.be.reverted;
    });

    it("only the owner can read their ranks", async () => {
      const id = await startedPvp(game, addr, alice, bob);
      const pieces = await game.getPieces(id);
      expect(Number(await fhevm.userDecryptEuint(FhevmType.euint8, pieces[0].rank, addr, alice))).to.eq(LEGAL[0]);
      expect(await canDecrypt(pieces[0].rank, addr, bob)).to.eq(false);
      expect(await canDecrypt(pieces[21].rank, addr, alice)).to.eq(false);
    });
  });

  describe("moves & battles", () => {
    /** alice (side 0) piece from row 2 steps to row 3; bob piece from row 5 steps to row 4; alice attacks. */
    async function setupBattle(r0: number[], r1: number[], col = 2) {
      const id = await startedPvp(game, addr, alice, bob, r0, r1);
      const a = p0(sq(2, col));
      const d = p1(sq(5, col));
      await (await game.connect(alice).move(id, a, sq(3, col))).wait();
      await (await game.connect(bob).move(id, d, sq(4, col))).wait();
      const rc = await (await game.connect(alice).move(id, a, sq(4, col))).wait();
      return { id, a, d, rc };
    }
    // put rank `ra` on alice's square (2,2) and `rd` on bob's (5,2)
    function armies(ra: number, rd: number) {
      const r0 = [...LEGAL];
      const i0 = p0(sq(2, 2));
      const j0 = r0.indexOf(ra);
      [r0[i0], r0[j0]] = [r0[j0], r0[i0]];
      const r1 = [...LEGAL];
      const i1 = SIDE1.indexOf(sq(5, 2));
      const j1 = r1.indexOf(rd);
      [r1[i1], r1[j1]] = [r1[j1], r1[i1]];
      return [r0, r1];
    }

    it("enforces turns, ownership and one-square orthogonal moves", async () => {
      const id = await startedPvp(game, addr, alice, bob);
      const a = p0(sq(2, 2));
      await expect(game.connect(bob).move(id, p1(sq(5, 2)), sq(4, 2))).to.be.revertedWithCustomError(game, "NotYourTurn");
      await expect(game.connect(alice).move(id, p1(sq(5, 2)), sq(4, 2))).to.be.revertedWithCustomError(game, "NotYourPiece");
      await expect(game.connect(alice).move(id, a, sq(4, 2))).to.be.revertedWithCustomError(game, "BadMove");
      await expect(game.connect(alice).move(id, a, sq(3, 3))).to.be.revertedWithCustomError(game, "BadMove");
      await expect(game.connect(alice).move(id, a, sq(1, 2))).to.be.revertedWithCustomError(game, "BadMove"); // own piece
      await expect(game.connect(carol).move(id, a, sq(3, 2))).to.be.revertedWithCustomError(game, "NotPlayer");
      const rc = await (await game.connect(alice).move(id, a, sq(3, 2))).wait();
      expect(events(rc, game, "Moved")[0].to).to.eq(BigInt(sq(3, 2)));
      expect((await game.getGame(id)).turn).to.eq(1n);
    });

    it("battle: higher rank wins and moves in; the verdict is the only thing revealed", async () => {
      const [r0, r1] = armies(14, 9);
      const { id, a, d, rc } = await setupBattle(r0, r1);
      const h = hcu(rc);
      console.log(`      battle HCU global=${h.global}`);
      await expect(game.connect(bob).move(id, 30, sq(4, 3))).to.be.revertedWithCustomError(game, "Pending");
      const { verdict } = await resolveBattle(game, id, carol);
      expect(verdict).to.eq(V.ATTACKER_WINS);
      const pieces = await game.getPieces(id);
      expect(pieces[d].alive).to.eq(false);
      expect(pieces[a].square).to.eq(BigInt(sq(4, 2)));
      expect(await canDecrypt(pieces[d].rank, addr, alice)).to.eq(false); // still secret
      expect((await game.getGame(id)).turn).to.eq(1n);
    });

    it("battle: a spy takes down a 5-star general", async () => {
      const [r0, r1] = armies(1, 14);
      const { id } = await setupBattle(r0, r1);
      expect((await resolveBattle(game, id, alice)).verdict).to.eq(V.ATTACKER_WINS);
    });

    it("battle: equal ranks both fall and both squares empty", async () => {
      const [r0, r1] = armies(7, 7);
      const { id, a, d } = await setupBattle(r0, r1);
      expect((await resolveBattle(game, id, bob)).verdict).to.eq(V.BOTH_FALL);
      const pieces = await game.getPieces(id);
      expect(pieces[a].alive || pieces[d].alive).to.eq(false);
      const board = await game.getBoard(id);
      expect(board[sq(3, 2)]).to.eq(0n);
      expect(board[sq(4, 2)]).to.eq(0n);
    });

    it("battle: capturing the flag wins the game", async () => {
      const [r0, r1] = armies(2, 0);
      const { id } = await setupBattle(r0, r1);
      const { verdict, rc } = await resolveBattle(game, id, alice);
      expect(verdict).to.eq(V.FLAG_CAPTURED);
      const [fin] = events(rc, game, "Finished");
      expect(fin.winner).to.eq(alice.address);
      expect((await game.getGame(id)).phase).to.eq(PHASE.Finished);
    });

    it("battle: a flag that attacks is lost and the defender wins", async () => {
      const [r0, r1] = armies(0, 2);
      const { id } = await setupBattle(r0, r1);
      const { verdict, rc } = await resolveBattle(game, id, alice);
      expect(verdict).to.eq(V.ATTACKER_FLAG_LOST);
      expect(events(rc, game, "Finished")[0].winner).to.eq(bob.address);
    });

    it("a forged verdict is rejected and cannot be replayed", async () => {
      const [r0, r1] = armies(3, 9);
      const { id } = await setupBattle(r0, r1);
      const { verdict, proof } = await battleVerdict(game, id);
      await expect(game.resolveBattle(id, V.ATTACKER_WINS, proof)).to.be.reverted;
      await (await game.resolveBattle(id, verdict, proof)).wait();
      await expect(game.resolveBattle(id, verdict, proof)).to.be.revertedWithCustomError(game, "NothingPending");
    });
  });

  describe("flag run, resign, timeout, audit", () => {
    async function runFlag(flagFirst: boolean) {
      const r0 = [...LEGAL];
      const i = p0(sq(2, 0));
      const j = r0.indexOf(flagFirst ? 0 : 5);
      [r0[i], r0[j]] = [r0[j], r0[i]];
      const id = await startedPvp(game, addr, alice, bob, r0, LEGAL);
      const runner = p0(sq(2, 0));
      const shuffler = p1(sq(5, 8));
      for (let row = 3; row <= 7; row++) {
        await (await game.connect(alice).move(id, runner, sq(row, 0))).wait();
        if (row < 7) {
          const at = (await game.getPieces(id))[shuffler].square;
          const to = Number(at) === sq(5, 8) ? sq(4, 8) : sq(5, 8);
          await (await game.connect(bob).move(id, shuffler, to)).wait();
        }
      }
      // it is bob's turn after the last move; bob shuffles once more
      const at = (await game.getPieces(id))[shuffler].square;
      await (await game.connect(bob).move(id, shuffler, Number(at) === sq(5, 8) ? sq(4, 8) : sq(5, 8))).wait();
      return { id, runner };
    }

    it("a flag that reaches the far row with no enemy beside it wins", async () => {
      const { id, runner } = await runFlag(true);
      await (await game.connect(alice).claimFlagRun(id, runner)).wait();
      const h = (await game.getGame(id)).claimIsFlag;
      const r = await fhevm.publicDecrypt([h]);
      const rc = await (await game.resolveFlagRun(id, r.clearValues[h], r.decryptionProof)).wait();
      expect(events(rc, game, "Finished")[0].reason).to.eq(3n);
    });

    it("a false flag-run claim only costs the turn", async () => {
      const { id, runner } = await runFlag(false);
      await (await game.connect(alice).claimFlagRun(id, runner)).wait();
      const h = (await game.getGame(id)).claimIsFlag;
      const r = await fhevm.publicDecrypt([h]);
      expect(Boolean(r.clearValues[h])).to.eq(false);
      await (await game.resolveFlagRun(id, false, r.decryptionProof)).wait();
      const g = await game.getGame(id);
      expect(g.phase).to.eq(PHASE.Playing);
      expect(g.turn).to.eq(1n);
    });

    it("a flag run can't be claimed away from the far row", async () => {
      const id = await startedPvp(game, addr, alice, bob);
      await expect(game.connect(alice).claimFlagRun(id, 0)).to.be.revertedWithCustomError(game, "NotFarRow");
    });

    it("resign hands the win to the opponent", async () => {
      const id = await startedPvp(game, addr, alice, bob);
      const rc = await (await game.connect(alice).resign(id)).wait();
      expect(events(rc, game, "Finished")[0].winner).to.eq(bob.address);
    });

    it("a stalled opponent loses on timeout", async () => {
      const id = await startedPvp(game, addr, alice, bob);
      await (await game.connect(alice).move(id, p0(sq(2, 2)), sq(3, 2))).wait();
      await expect(game.connect(alice).claimTimeout(id)).to.be.revertedWithCustomError(game, "NotTimedOut");
      await network.provider.send("evm_increaseTime", [601]);
      await network.provider.send("evm_mine");
      await expect(game.connect(bob).claimTimeout(id)).to.be.revertedWithCustomError(game, "NotTimedOut");
      const rc = await (await game.connect(alice).claimTimeout(id)).wait();
      expect(events(rc, game, "Finished")[0].winner).to.eq(alice.address);
    });

    it("after the game, every rank can be revealed once for the audit", async () => {
      const id = await startedPvp(game, addr, alice, bob);
      await expect(game.revealForAudit(id)).to.be.revertedWithCustomError(game, "BadPhase");
      await (await game.connect(bob).resign(id)).wait();
      await (await game.revealForAudit(id)).wait();
      const handles = (await game.getPieces(id)).map((p: any) => p.rank);
      const res = await fhevm.publicDecrypt(handles);
      const ranks = handles.map((h: string) => Number(res.clearValues[h as `0x${string}`]));
      expect(ranks.slice(0, 21)).to.deep.eq(LEGAL);
      await expect(game.revealForAudit(id)).to.be.revertedWithCustomError(game, "AlreadyRevealed");
    });
  });

  describe("session keys", () => {
    it("a session key moves for its owner and reads only its owner's ranks", async () => {
      const { id } = await create(game, alice, false);
      await (await game.connect(bob).join(id)).wait();
      await (await game.connect(alice).setSession(id, sess.address)).wait();
      await seal(game, addr, id, alice, SIDE0, LEGAL);
      await seal(game, addr, id, bob, SIDE1, LEGAL);
      await prove(game, id, 0, alice);
      await prove(game, id, 1, bob);
      const pieces = await game.getPieces(id);
      expect(await canDecrypt(pieces[0].rank, addr, sess)).to.eq(true);
      expect(await canDecrypt(pieces[21].rank, addr, sess)).to.eq(false);
      const rc = await (await game.connect(sess).move(id, p0(sq(2, 2)), sq(3, 2))).wait();
      expect(events(rc, game, "Moved")[0].side).to.eq(0n);
      await expect(game.connect(sess).setSession(id, carol.address)).to.be.revertedWithCustomError(game, "NotOwner");
    });
  });

  describe("vs computer", () => {
    it("the computer army is generated from FHE randomness, legal, and hidden from everyone", async () => {
      const { id, rc } = await create(game, alice, true);
      const h = hcu(rc);
      console.log(`      createGame(vsBot) HCU global=${h.global} depth=${h.depth}`);
      expect(h.global).to.be.lte(HCU_GLOBAL);
      const pieces = await game.getPieces(id);
      expect(await canDecrypt(pieces[21].rank, addr, alice)).to.eq(false);
      await seal(game, addr, id, alice, SIDE0, LEGAL);
      await prove(game, id, 0, alice);
      await (await game.connect(alice).resign(id)).wait();
      await (await game.revealForAudit(id)).wait();
      const handles = pieces.slice(21).map((p: any) => p.rank);
      const res = await fhevm.publicDecrypt(handles);
      const bot = handles.map((x: string) => Number(res.clearValues[x as `0x${string}`])).sort((x: number, y: number) => x - y);
      expect(bot).to.deep.eq(LEGAL);
    });

    it("the computer replies inside the player's transaction and a full game can be played", async () => {
      const { id } = await create(game, alice, true);
      await seal(game, addr, id, alice, SIDE0, LEGAL);
      await prove(game, id, 0, alice);
      let battles = 0;
      for (let i = 0; i < 250; i++) {
        const g = await game.getGame(id);
        if (g.phase === PHASE.Finished) break;
        if (g.battlePending) {
          await resolveBattle(game, id, alice);
          battles++;
          continue;
        }
        // alice: advance the front-most piece that can move forward (or sideways)
        const pieces = await game.getPieces(id);
        const board = await game.getBoard(id);
        let moved = false;
        const order = [...Array(21).keys()].filter((k) => pieces[k].alive).sort((x, y) => Number(pieces[y].square) - Number(pieces[x].square));
        for (const k of order) {
          const s = Number(pieces[k].square);
          for (const t of [s + 9, s % 9 < 8 ? s + 1 : -1, s % 9 > 0 ? s - 1 : -1, s - 9]) {
            if (t < 0 || t >= 72) continue;
            const occ = Number(board[t]);
            if (occ !== 0 && occ - 1 < 21) continue;
            const rc = await (await game.connect(alice).move(id, k, t)).wait();
            if (i === 0) expect(events(rc, game, "Moved").some((e: any) => e.side === 1n)).to.eq(true);
            moved = true;
            break;
          }
          if (moved) break;
        }
        if (!moved) break;
      }
      const g = await game.getGame(id);
      console.log(`      vs computer: phase=${g.phase} moves=${g.moves} battles=${battles} winner=${g.winner}`);
      expect(battles).to.be.gte(1);
      expect(g.phase).to.eq(PHASE.Finished);
    });
  });
});

describe("SpiesGame: sponsored prize (third party pays, players never do)", function () {
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner, sponsor: HardhatEthersSigner;
  let game: any, addr: string, token: any, tokenAddr: string;
  before(async function () {
    if (!fhevm.isMock) this.skip();
    [, alice, bob, sponsor] = await ethers.getSigners();
  });
  beforeEach(async () => {
    token = await (await ethers.getContractFactory("MockConfidentialToken")).deploy();
    tokenAddr = await token.getAddress();
    ({ game, addr } = await deploy(tokenAddr));
    await (await token.mint(sponsor.address, 1000)).wait();
    await (await token.connect(sponsor).setOperator(addr, 2 ** 40)).wait();
  });
  const bal = async (s: HardhatEthersSigner) =>
    Number(await fhevm.userDecryptEuint(FhevmType.euint64, await token.confidentialBalanceOf(s.address), tokenAddr, s));
  async function fund(id: bigint, from: HardhatEthersSigner, amount: number) {
    const inp = fhevm.createEncryptedInput(addr, from.address);
    inp.add64(amount);
    const enc = await inp.encrypt();
    return game.connect(from).sponsorPrize(id, enc.handles[0], enc.inputProof);
  }

  it("pays the sponsored prize to the winner confidentially", async () => {
    const id = await startedPvp(game, addr, alice, bob);
    await (await fund(id, sponsor, 250)).wait();
    expect(await bal(sponsor)).to.eq(750);
    await (await game.connect(bob).resign(id)).wait();
    expect(await bal(alice)).to.eq(250);
  });

  it("players cannot sponsor their own game, and only one prize per game", async () => {
    const id = await startedPvp(game, addr, alice, bob);
    await expect(fund(id, alice, 10)).to.be.revertedWithCustomError(game, "PlayersCannotSponsor");
    await (await fund(id, sponsor, 10)).wait();
    await expect(fund(id, sponsor, 10)).to.be.revertedWithCustomError(game, "PrizeTaken");
  });

  it("returns the prize to the sponsor if the computer wins", async () => {
    const { id } = await create(game, alice, true);
    await (await fund(id, sponsor, 100)).wait();
    await seal(game, addr, id, alice, SIDE0, LEGAL);
    await prove(game, id, 0, alice);
    await (await game.connect(alice).resign(id)).wait();
    expect(await bal(sponsor)).to.eq(1000);
  });
});
