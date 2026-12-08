import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { expect } from "chai";
import { deployTable, idFrom, events, decryptHand, canDecrypt, hcuOf, HCU_GLOBAL_CAP, HCU_DEPTH_CAP } from "./helpers";

describe("DoubtTable: lobby & deal", function () {
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner, carol: HardhatEthersSigner;
  let table: any, addr: string;

  before(async function () {
    if (!fhevm.isMock) this.skip();
    [, alice, bob, carol] = await ethers.getSigners();
  });
  beforeEach(async () => ({ table, addr } = await deployTable()));

  it("creates a table with the creator in seat 0", async () => {
    const id = idFrom(await (await table.connect(alice).createTable(3, 0, true)).wait(), table);
    const t = await table.getTable(id);
    expect(t.creator).to.eq(alice.address);
    expect(t.phase).to.eq(1n);
    expect(await table.seatOf(id, alice.address)).to.eq(1n);
  });

  it("rejects bad seat counts and stakes without a token", async () => {
    await expect(table.createTable(1, 0, true)).to.be.revertedWithCustomError(table, "BadSeats");
    await expect(table.createTable(6, 0, true)).to.be.revertedWithCustomError(table, "BadSeats");
    await expect(table.createTable(3, 5, true)).to.be.revertedWithCustomError(table, "NoToken");
  });

  it("blocks double-join, full tables, and non-creator start", async () => {
    const id = idFrom(await (await table.connect(alice).createTable(2, 0, true)).wait(), table);
    await expect(table.connect(alice).join(id)).to.be.revertedWithCustomError(table, "AlreadySeated");
    await (await table.connect(bob).join(id)).wait();
    await expect(table.connect(carol).join(id)).to.be.revertedWithCustomError(table, "TableFull");
    await expect(table.connect(bob).start(id)).to.be.revertedWithCustomError(table, "NotCreator");
  });

  it("start fills empty seats with house players and deals 5 encrypted cards each", async () => {
    const id = idFrom(await (await table.connect(alice).createTable(4, 0, true)).wait(), table);
    await (await table.connect(bob).join(id)).wait();
    await (await table.connect(alice).start(id)).wait();
    const seats = await table.getSeats(id);
    expect(seats[2].isHouse).to.eq(true);
    expect(seats[3].player).to.eq(await table.houseAddress(3));
    expect((await table.getTable(id)).phase).to.eq(2n);
    expect((await table.dealtOf(id)).length).to.eq(20);
    await expect(table.connect(carol).join(id)).to.be.revertedWithCustomError(table, "NotInLobby");
  });

  it("only the owner can read their cards", async () => {
    const id = idFrom(await (await table.connect(alice).createTable(2, 0, true)).wait(), table);
    await (await table.connect(bob).join(id)).wait();
    await (await table.connect(alice).start(id)).wait();
    const hand = await decryptHand(table, addr, id, 0, alice);
    hand.forEach((c) => expect(c).to.be.within(0, 4));
    const [first] = await table.handOf(id, 0);
    expect(await canDecrypt(first, addr, bob)).to.eq(false);
    expect(await canDecrypt(first, addr, carol)).to.eq(false);
  });

  it("quickGame deals a 5-seat table vs house in one tx within HCU limits", async () => {
    const rc = await (await table.connect(alice).quickGame(5)).wait();
    const id = idFrom(rc, table);
    expect(events(rc, table, "Started").length).to.eq(1);
    expect((await table.getTable(id)).phase).to.be.oneOf([2n, 3n]);
    const h = hcuOf(rc);
    console.log(`      quickGame(5) HCU global=${h.global} depth=${h.depth}`);
    expect(h.global).to.be.lte(HCU_GLOBAL_CAP);
    expect(h.depth).to.be.lte(HCU_DEPTH_CAP);
  });
});
