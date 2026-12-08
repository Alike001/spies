import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { expect } from "chai";
import { deployTable, humanTable, decryptHand, canDecrypt, doubtResult, resolve, pick, events } from "./helpers";

describe("DoubtTable: Doubt!, TRUTH/LIE and the Fuse", function () {
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner;
  let table: any, addr: string;

  before(async function () {
    if (!fhevm.isMock) this.skip();
    [, alice, bob] = await ethers.getSigners();
  });
  beforeEach(async () => ({ table, addr } = await deployTable()));

  /** Finds a fresh table where the current player can play `mode`. */
  async function setup(mode: "truth" | "lie") {
    for (let i = 0; i < 25; i++) {
      const id = await humanTable(table, alice, bob);
      const seat = Number((await table.getTable(id)).turn);
      const [cur, other] = seat === 0 ? [alice, bob] : [bob, alice];
      const hand = await decryptHand(table, addr, id, seat, cur);
      const idx = pick(hand, 0, mode, 2);
      if (idx) return { id, seat, cur, other, idx };
    }
    throw new Error("no suitable hand");
  }

  it("LIE: the liar takes the pile (and gains sight of it) or their fuse blows", async () => {
    const { id, seat, cur, other, idx } = await setup("lie");
    await (await table.connect(cur).play(id, idx, 0)).wait();
    const pile: string[] = await table.pileOf(id);
    await (await table.connect(other).callDoubt(id)).wait();
    const r = await resolve(table, id, other);
    expect(r.lie).to.eq(true);
    const [ev] = events(r.rc, table, "DoubtResolved");
    expect(Number(ev.loser)).to.eq(seat);
    if (r.boom) {
      expect((await table.getSeats(id))[seat].alive).to.eq(false);
      expect((await table.getTable(id)).phase).to.eq(3n); // 2 players: last standing wins
    } else {
      expect((await table.handOf(id, seat)).length).to.eq(5 - idx.length + pile.length);
      expect(await canDecrypt(pile[0], addr, cur)).to.eq(true);
      expect((await table.getSeats(id))[seat].burned).to.eq(1n);
    }
  });

  it("TRUTH: the doubter takes the pile, the claimer's cards stay hidden from the doubter", async () => {
    const { id, seat, cur, other, idx } = await setup("truth");
    await (await table.connect(cur).play(id, idx, 0)).wait();
    const pile: string[] = await table.pileOf(id);
    expect(await canDecrypt(pile[0], addr, other)).to.eq(false);
    await (await table.connect(other).callDoubt(id)).wait();
    const r = await resolve(table, id, cur);
    expect(r.lie).to.eq(false);
    const [ev] = events(r.rc, table, "DoubtResolved");
    expect(Number(ev.loser)).to.eq(1 - seat);
    if (!r.boom) expect(await canDecrypt(pile[0], addr, other)).to.eq(true);
  });

  it("a forged verdict is rejected", async () => {
    const { id, cur, other, idx } = await setup("lie");
    await (await table.connect(cur).play(id, idx, 0)).wait();
    await (await table.connect(other).callDoubt(id)).wait();
    const r = await doubtResult(table, id);
    await expect(table.resolveDoubt(id, !r.lie, r.boom, r.proof)).to.be.reverted;
    await expect(table.resolveDoubt(id, r.lie, !r.boom, r.proof)).to.be.reverted;
  });

  it("cannot doubt yourself, doubt nothing, or play while a doubt is pending", async () => {
    const { id, cur, other, idx } = await setup("truth");
    await expect(table.connect(other).callDoubt(id)).to.be.revertedWithCustomError(table, "NothingToDoubt");
    await (await table.connect(cur).play(id, idx, 0)).wait();
    await expect(table.connect(cur).callDoubt(id)).to.be.revertedWithCustomError(table, "CannotDoubtSelf");
    await (await table.connect(other).callDoubt(id)).wait();
    await expect(table.connect(other).play(id, [0], 1)).to.be.revertedWithCustomError(table, "DoubtPending");
    await expect(table.connect(cur).callDoubt(id)).to.be.revertedWithCustomError(table, "DoubtPending");
  });

  it("a resolved doubt cannot be replayed", async () => {
    const { id, cur, other, idx } = await setup("truth");
    await (await table.connect(cur).play(id, idx, 0)).wait();
    await (await table.connect(other).callDoubt(id)).wait();
    const r = await doubtResult(table, id);
    await (await table.resolveDoubt(id, r.lie, r.boom, r.proof)).wait();
    await expect(table.resolveDoubt(id, r.lie, r.boom, r.proof)).to.be.revertedWithCustomError(table, "NoPendingDoubt");
  });

  it("full scripted game: repeated doubts burn fuses until the game ends", async () => {
    const id = await humanTable(table, alice, bob);
    let booms = 0;
    for (let i = 0; i < 60; i++) {
      const t = await table.getTable(id);
      if (t.phase === 3n) break;
      const [cur, other] = Number(t.turn) === 0 ? [alice, bob] : [bob, alice];
      if (t.hasCandidate) {
        await (await table.connect(cur).accept(id)).wait();
        break;
      }
      await (await table.connect(cur).play(id, [0], t.tableRank)).wait();
      await (await table.connect(other).callDoubt(id)).wait();
      const r = await resolve(table, id, other);
      if (r.boom) booms++;
    }
    const t = await table.getTable(id);
    expect(t.phase).to.eq(3n);
    const seats = await table.getSeats(id);
    const burned = Number(seats[0].burned) + Number(seats[1].burned);
    console.log(`      game over: winner seat ${t.winner}, booms=${booms}, safe burns=${burned}`);
    expect(burned + booms).to.be.gte(1);
  });
});
