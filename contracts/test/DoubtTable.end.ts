import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm, network } from "hardhat";
import { expect } from "chai";
import { deployTable, humanTable, idFrom, events } from "./helpers";

describe("DoubtTable: winning, AFK and audit", function () {
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner;
  let table: any, addr: string;

  before(async function () {
    if (!fhevm.isMock) this.skip();
    [, alice, bob] = await ethers.getSigners();
  });
  beforeEach(async () => ({ table, addr } = await deployTable()));

  const who = (seat: bigint | number) => (Number(seat) === 0 ? [alice, bob] : [bob, alice]);

  /** Both players dump 3,3 then 2 cards without doubts: the first to empty becomes the candidate. */
  async function toCandidate(id: bigint) {
    for (const n of [3, 3, 2]) {
      const t = await table.getTable(id);
      const [cur] = who(t.turn);
      const idx = Array.from({ length: n }, (_, k) => n - 1 - k);
      await (await table.connect(cur).play(id, idx, t.tableRank)).wait();
    }
    return table.getTable(id);
  }

  it("emptying your hand makes you the candidate; the next player must accept or doubt", async () => {
    const id = await humanTable(table, alice, bob);
    const t = await toCandidate(id);
    expect(t.hasCandidate).to.eq(true);
    const [cur, other] = who(t.turn);
    await expect(table.connect(cur).play(id, [0], t.tableRank)).to.be.revertedWithCustomError(table, "MustAcceptOrDoubt");
    await expect(table.connect(other).accept(id)).to.be.revertedWithCustomError(table, "NotYourTurn");
    const rc = await (await table.connect(cur).accept(id)).wait();
    const [fin] = events(rc, table, "Finished");
    expect(fin.winner).to.eq(t.candidate);
    expect((await table.getTable(id)).phase).to.eq(3n);
  });

  it("accept without a candidate reverts", async () => {
    const id = await humanTable(table, alice, bob);
    const [cur] = who((await table.getTable(id)).turn);
    await expect(table.connect(cur).accept(id)).to.be.revertedWithCustomError(table, "NoCandidate");
  });

  it("a stalled player is auto-played after the AFK timeout", async () => {
    const id = await humanTable(table, alice, bob);
    const t = await table.getTable(id);
    await expect(table.skipStalled(id)).to.be.revertedWithCustomError(table, "NotStalled");
    await network.provider.send("evm_increaseTime", [181]);
    await network.provider.send("evm_mine");
    const rc = await (await table.skipStalled(id)).wait();
    expect(events(rc, table, "TurnSkipped")[0].seat).to.eq(t.turn);
    expect((await table.handOf(id, t.turn)).length).to.eq(4);
  });

  it("audit reveal opens every dealt card and every spark after the game, once", async () => {
    const id = await humanTable(table, alice, bob);
    await expect(table.revealForAudit(id)).to.be.revertedWithCustomError(table, "NotFinished");
    const t = await toCandidate(id);
    await (await table.connect(who(t.turn)[0]).accept(id)).wait();
    await (await table.revealForAudit(id)).wait();
    const dealt: string[] = await table.dealtOf(id);
    const sparks = (await table.getSeats(id)).map((s: any) => s.spark);
    const res = await fhevm.publicDecrypt([...dealt, ...sparks]);
    dealt.forEach((h) => expect(Number(res.clearValues[h as `0x${string}`])).to.be.within(0, 4));
    sparks.forEach((h: string) => expect(Number(res.clearValues[h as `0x${string}`])).to.be.within(0, 7));
    await expect(table.revealForAudit(id)).to.be.revertedWithCustomError(table, "AlreadyRevealed");
  });

  it("audit reveal is refused on tables created without audit mode", async () => {
    const id = await humanTable(table, alice, bob, false);
    const t = await toCandidate(id);
    await (await table.connect(who(t.turn)[0]).accept(id)).wait();
    await expect(table.revealForAudit(id)).to.be.revertedWithCustomError(table, "AuditDisabled");
  });

  it("a solo game against the house can be played to the end", async () => {
    const id = idFrom(await (await table.connect(alice).quickGame(3)).wait(), table);
    for (let i = 0; i < 80; i++) {
      const t = await table.getTable(id);
      if (t.phase === 3n) break;
      if (t.doubtPending) {
        const res = await fhevm.publicDecrypt([t.pendingLie, t.pendingBoom]);
        await (
          await table.resolveDoubt(id, res.clearValues[t.pendingLie], res.clearValues[t.pendingBoom], res.decryptionProof)
        ).wait();
        continue;
      }
      if (t.hasCandidate) {
        await (await table.connect(alice).accept(id)).wait();
        continue;
      }
      await (await table.connect(alice).play(id, [0], t.tableRank)).wait();
    }
    const t = await table.getTable(id);
    console.log(`      solo vs house finished: winner seat ${t.winner} after ${t.plays} plays`);
    expect(t.phase).to.eq(3n);
  });
});
