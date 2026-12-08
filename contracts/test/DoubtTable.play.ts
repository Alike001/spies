import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { expect } from "chai";
import { deployTable, idFrom, events, humanTable, hcuOf, HCU_GLOBAL_CAP, HCU_DEPTH_CAP } from "./helpers";

describe("DoubtTable: face-down play & house turns", function () {
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner;
  let table: any, addr: string, id: bigint;
  let cur: HardhatEthersSigner, other: HardhatEthersSigner, curSeat: number;

  before(async function () {
    if (!fhevm.isMock) this.skip();
    [, alice, bob] = await ethers.getSigners();
  });
  beforeEach(async () => {
    ({ table, addr } = await deployTable());
    id = await humanTable(table, alice, bob);
    curSeat = Number((await table.getTable(id)).turn);
    [cur, other] = curSeat === 0 ? [alice, bob] : [bob, alice];
  });

  it("only the player whose turn it is may play", async () => {
    await expect(table.connect(other).play(id, [0], 0)).to.be.revertedWithCustomError(table, "NotYourTurn");
  });

  it("rejects 0 or 4 cards, unsorted indexes and a wrong claim", async () => {
    await expect(table.connect(cur).play(id, [], 0)).to.be.revertedWithCustomError(table, "BadCount");
    await expect(table.connect(cur).play(id, [3, 2, 1, 0], 0)).to.be.revertedWithCustomError(table, "BadCount");
    await expect(table.connect(cur).play(id, [0, 1], 0)).to.be.revertedWithCustomError(table, "BadIndex");
    await expect(table.connect(cur).play(id, [7], 0)).to.be.revertedWithCustomError(table, "BadIndex");
    await expect(table.connect(cur).play(id, [0], 2)).to.be.revertedWithCustomError(table, "BadClaim");
  });

  it("moves cards face down to the pile, rotates rank and passes the turn", async () => {
    const rc = await (await table.connect(cur).play(id, [4, 2], 0)).wait();
    const [ev] = events(rc, table, "Played");
    expect(ev.count).to.eq(2n);
    expect(ev.claim).to.eq(0n);
    expect(ev.handLeft).to.eq(3n);
    expect((await table.pileOf(id)).length).to.eq(2);
    const t = await table.getTable(id);
    expect(t.tableRank).to.eq(1n);
    expect(Number(t.turn)).to.eq(1 - curSeat);
    expect(t.openPlay).to.eq(true);
  });

  it("the next player can play over an un-doubted claim", async () => {
    await (await table.connect(cur).play(id, [0], 0)).wait();
    await (await table.connect(other).play(id, [1, 0], 1)).wait();
    expect((await table.pileOf(id)).length).to.eq(3);
  });

  it("house seats respond inside the human's transaction", async () => {
    const qid = idFrom(await (await table.connect(alice).quickGame(4)).wait(), table);
    let t = await table.getTable(qid);
    expect(t.turn).to.eq(0n); // houses played until the human's turn
    const rc = await (await table.connect(alice).play(qid, [0], t.tableRank)).wait();
    const houseActs = events(rc, table, "Played").length - 1 + events(rc, table, "DoubtCalled").length;
    expect(houseActs).to.be.gte(1);
    t = await table.getTable(qid);
    expect(t.doubtPending || Number(t.turn) === 0 || t.phase === 3n).to.eq(true);
  });

  it("a 3-card play with 4 house replies stays within HCU limits", async () => {
    const qid = idFrom(await (await table.connect(alice).quickGame(5)).wait(), table);
    const t = await table.getTable(qid);
    const rc = await (await table.connect(alice).play(qid, [4, 3, 2], t.tableRank)).wait();
    const h = hcuOf(rc);
    console.log(`      play(3)+houses HCU global=${h.global} depth=${h.depth}`);
    expect(h.global).to.be.lte(HCU_GLOBAL_CAP);
    expect(h.depth).to.be.lte(HCU_DEPTH_CAP);
  });

  it("non-seated addresses cannot act", async () => {
    const [, , , mallory] = await ethers.getSigners();
    await expect(table.connect(mallory).play(id, [0], 0)).to.be.revertedWithCustomError(table, "NotSeated");
    await expect(table.connect(mallory).callDoubt(id)).to.be.revertedWithCustomError(table, "NotSeated");
  });
});
