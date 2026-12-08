import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm, network } from "hardhat";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { deployTable, deployToken, humanTable, idFrom, canDecrypt, resolve, decryptHand, pick, events } from "./helpers";

describe("DoubtTable: session keys, private stats, reactions", function () {
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner, sess: HardhatEthersSigner, sess2: HardhatEthersSigner;
  let table: any, addr: string;

  before(async function () {
    if (!fhevm.isMock) this.skip();
    [, alice, bob, sess, sess2] = await ethers.getSigners();
  });
  beforeEach(async () => ({ table, addr } = await deployTable()));

  async function sessionTable() {
    const id = idFrom(await (await table.connect(alice).createTable(2, 0, true)).wait(), table);
    await (await table.connect(bob).join(id)).wait();
    await (await table.connect(alice).setSession(id, sess.address)).wait();
    await (await table.connect(alice).start(id)).wait();
    return id;
  }

  it("a session key acts for its owner's seat", async () => {
    const id = await sessionTable();
    expect(await table.seatOf(id, sess.address)).to.eq(1n);
    let t = await table.getTable(id);
    if (t.turn === 1n) {
      await (await table.connect(bob).play(id, [0], t.tableRank)).wait();
      t = await table.getTable(id);
    }
    const rc = await (await table.connect(sess).play(id, [0], t.tableRank)).wait();
    expect(events(rc, table, "Played")[0].seat).to.eq(0n);
  });

  it("a session key can read its owner's cards but not the opponent's", async () => {
    const id = await sessionTable();
    const [mine] = await table.handOf(id, 0);
    const [theirs] = await table.handOf(id, 1);
    expect(await canDecrypt(mine, addr, sess)).to.eq(true);
    expect(await canDecrypt(theirs, addr, sess)).to.eq(false);
  });

  it("rotating the session revokes the old key; only the owner may set it", async () => {
    const id = await sessionTable();
    await expect(table.connect(sess).setSession(id, sess2.address)).to.be.revertedWithCustomError(table, "NotOwner");
    await (await table.connect(alice).setSession(id, sess2.address)).wait();
    expect(await table.seatOf(id, sess.address)).to.eq(0n);
    await expect(table.connect(sess).react(id, 1)).to.be.revertedWithCustomError(table, "NotSeated");
    const [mine] = await table.handOf(id, 0);
    expect(await canDecrypt(mine, addr, sess2)).to.eq(true);
  });

  it("bluff stats are encrypted and readable only by the player", async () => {
    for (let i = 0; i < 25; i++) {
      const id = await humanTable(table, alice, bob);
      const t = await table.getTable(id);
      if (t.turn !== 0n) continue;
      const hand = await decryptHand(table, addr, id, 0, alice);
      const idx = pick(hand, 0, "lie");
      if (!idx) continue;
      await (await table.connect(alice).play(id, idx, 0)).wait();
      await (await table.connect(bob).callDoubt(id)).wait();
      await resolve(table, id, bob);
      const [plays, lies, caught] = await table.statsOf(alice.address);
      const dec = async (h: string) => Number(await fhevm.userDecryptEuint(FhevmType.euint16, h, addr, alice));
      expect(await dec(plays)).to.eq(1);
      expect(await dec(lies)).to.eq(1);
      expect(await dec(caught)).to.eq(1);
      let denied = false;
      try {
        await fhevm.userDecryptEuint(FhevmType.euint16, lies, addr, bob);
      } catch {
        denied = true;
      }
      expect(denied).to.eq(true);
      return;
    }
    throw new Error("no suitable deal");
  });

  it("reactions are seat-only, rate-limited and bounded", async () => {
    const id = await humanTable(table, alice, bob);
    const rc = await (await table.connect(alice).react(id, 3)).wait();
    expect(events(rc, table, "Reacted")[0].emoji).to.eq(3n);
    await expect(table.connect(alice).react(id, 2)).to.be.revertedWithCustomError(table, "TooFast");
    await expect(table.connect(bob).react(id, 9)).to.be.revertedWithCustomError(table, "BadEmoji");
    await network.provider.send("evm_increaseTime", [6]);
    await expect(table.connect(alice).react(id, 2)).to.not.be.reverted;
  });
});

describe("DoubtTable: confidential cUSDT stakes", function () {
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner, carol: HardhatEthersSigner;
  let table: any, addr: string, token: any, tokenAddr: string;
  const until = 2 ** 40;

  before(async function () {
    if (!fhevm.isMock) this.skip();
    [, alice, bob, carol] = await ethers.getSigners();
  });
  beforeEach(async () => {
    ({ token, tokenAddr } = await deployToken());
    ({ table, addr } = await deployTable(tokenAddr));
    for (const [s, amt] of [
      [alice, 100],
      [bob, 100],
      [carol, 5],
    ] as const) {
      await (await token.mint(s.address, amt)).wait();
      await (await token.connect(s).setOperator(addr, until)).wait();
    }
  });

  const bal = async (s: HardhatEthersSigner) =>
    Number(await fhevm.userDecryptEuint(FhevmType.euint64, await token.confidentialBalanceOf(s.address), tokenAddr, s));
  const dec64 = async (h: string, s: HardhatEthersSigner) => Number(await fhevm.userDecryptEuint(FhevmType.euint64, h, addr, s));
  const decB = async (h: string, s: HardhatEthersSigner) => await fhevm.userDecryptEbool(h, addr, s);

  it("escrows the buy-in confidentially and builds a hidden pot", async () => {
    const id = idFrom(await (await table.connect(alice).createTable(2, 10, true)).wait(), table);
    await (await table.connect(bob).join(id)).wait();
    expect(await dec64((await table.getTable(id)).pot, alice)).to.eq(20);
    expect(await bal(alice)).to.eq(90);
  });

  it("an underfunded player joins unpaid and adds nothing to the pot", async () => {
    const id = idFrom(await (await table.connect(alice).createTable(3, 10, true)).wait(), table);
    await (await table.connect(carol).join(id)).wait();
    const seats = await table.getSeats(id);
    expect(await decB(seats[1].paid, carol)).to.eq(false);
    expect(await dec64((await table.getTable(id)).pot, alice)).to.eq(10);
    expect(await bal(carol)).to.eq(5);
  });

  it("pays the whole pot to the winner", async () => {
    const id = idFrom(await (await table.connect(alice).createTable(2, 10, true)).wait(), table);
    await (await table.connect(bob).join(id)).wait();
    await (await table.connect(alice).start(id)).wait();
    for (const n of [3, 3, 2]) {
      const t = await table.getTable(id);
      const cur = t.turn === 0n ? alice : bob;
      await (await table.connect(cur).play(id, Array.from({ length: n }, (_, k) => n - 1 - k), t.tableRank)).wait();
    }
    const t = await table.getTable(id);
    await (await table.connect(t.turn === 0n ? alice : bob).accept(id)).wait();
    const winner = Number((await table.getTable(id)).winner) === 0 ? alice : bob;
    const loser = winner === alice ? bob : alice;
    expect(await bal(winner)).to.eq(110);
    expect(await bal(loser)).to.eq(90);
  });
});
