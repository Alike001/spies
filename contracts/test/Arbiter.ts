import { ethers, fhevm } from "hardhat";
import { expect } from "chai";
import { V, LEGAL } from "./helpers";

describe("Arbiter kit: the encrypted referee", function () {
  let h: any;
  before(function () {
    if (!fhevm.isMock) this.skip();
  });
  beforeEach(async () => (h = await (await ethers.getContractFactory("ArbiterHarness")).deploy()));

  async function judge(a: number, d: number) {
    await (await h.judge(a, d)).wait();
    const v = await h.lastVerdict();
    return Number((await fhevm.publicDecrypt([v])).clearValues[v]);
  }
  async function legal(r: number[]) {
    await (await h.legal(r)).wait();
    const v = await h.lastLegal();
    return Boolean((await fhevm.publicDecrypt([v])).clearValues[v]);
  }

  const cases: [string, number, number, number][] = [
    ["higher rank wins (5-star vs 4-star)", 14, 13, V.ATTACKER_WINS],
    ["lower rank loses (sergeant vs captain)", 3, 6, V.DEFENDER_WINS],
    ["equal ranks both fall", 7, 7, V.BOTH_FALL],
    ["two privates both fall", 2, 2, V.BOTH_FALL],
    ["spy attacking a general wins", 1, 14, V.ATTACKER_WINS],
    ["spy defending against a general wins", 14, 1, V.DEFENDER_WINS],
    ["spy beats a sergeant", 1, 3, V.ATTACKER_WINS],
    ["private beats an attacking spy", 1, 2, V.DEFENDER_WINS],
    ["private attacking a spy wins", 2, 1, V.ATTACKER_WINS],
    ["spies both fall", 1, 1, V.BOTH_FALL],
    ["any piece captures the flag", 2, 0, V.FLAG_CAPTURED],
    ["spy captures the flag", 1, 0, V.FLAG_CAPTURED],
    ["flag attacking flag wins", 0, 0, V.FLAG_CAPTURED],
    ["flag attacking a piece is lost", 0, 2, V.ATTACKER_FLAG_LOST],
  ];
  for (const [name, a, d, want] of cases) it(name, async () => expect(await judge(a, d)).to.eq(want));

  it("accepts a legal army in any order", async () => {
    expect(await legal(LEGAL)).to.eq(true);
    expect(await legal([...LEGAL].reverse())).to.eq(true);
  });
  it("rejects an extra general (a private swapped for a 5-star)", async () => {
    const r = [...LEGAL];
    r[3] = 14;
    expect(await legal(r)).to.eq(false);
  });
  it("rejects two flags", async () => {
    const r = [...LEGAL];
    r[3] = 0;
    expect(await legal(r)).to.eq(false);
  });
  it("rejects out-of-range ranks", async () => {
    const r = [...LEGAL];
    r[0] = 200;
    expect(await legal(r)).to.eq(false);
  });
  it("rejects a carry trick (8 spies instead of a sergeant + others)", async () => {
    // 8^1 * 8 == 8^2: tries to fake counts via carries; total piece count stays 21
    const r = [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    expect(await legal(r)).to.eq(false);
  });
});
