import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";
import { canDecrypt } from "./helpers";

describe("HiddenHand kit", function () {
  let alice: HardhatEthersSigner, bob: HardhatEthersSigner, carol: HardhatEthersSigner;
  let h: any, addr: string;

  before(async function () {
    if (!fhevm.isMock) this.skip();
    [, alice, bob, carol] = await ethers.getSigners();
  });
  beforeEach(async () => {
    h = await (await ethers.getContractFactory("HiddenHandHarness")).deploy();
    addr = await h.getAddress();
  });

  async function lieOf(cards: number[], claim: number) {
    await (await h.setCards(cards)).wait();
    await (await h.computeLie(claim)).wait();
    const handle = await h.lastLie();
    const r = await fhevm.publicDecrypt([handle]);
    return Boolean(r.clearValues[handle]);
  }

  it("draw() yields uniform ranks in [0,3]", async () => {
    await (await h.connect(alice).drawMany(40, false)).wait();
    const cards: string[] = await h.allCards();
    const vals: number[] = [];
    for (const c of cards) vals.push(Number(await fhevm.userDecryptEuint(FhevmType.euint8, c, addr, alice)));
    vals.forEach((v) => expect(v).to.be.within(0, 3));
    expect(new Set(vals).size).to.be.gte(3);
  });

  it("drawWithJoker() yields values in [0,4] with a Joker share of ~1/8", async () => {
    let all: number[] = [];
    for (let i = 0; i < 4; i++) {
      await (await h.connect(alice).drawMany(50, true)).wait();
      const cards: string[] = await h.allCards();
      for (const c of cards) all.push(Number(await fhevm.userDecryptEuint(FhevmType.euint8, c, addr, alice)));
    }
    all.forEach((v) => expect(v).to.be.within(0, 4));
    const jokers = all.filter((v) => v === 4).length / all.length;
    expect(jokers).to.be.within(0.04, 0.22);
  });

  it("truthful play is not a lie", async () => expect(await lieOf([1, 1], 1)).to.eq(false));
  it("one wrong card makes the play a lie", async () => expect(await lieOf([1, 2], 1)).to.eq(true));
  it("a Joker honours any claim", async () => expect(await lieOf([4, 3], 3)).to.eq(false));
  it("all-Joker play is truthful", async () => expect(await lieOf([4, 4, 4], 0)).to.eq(false));

  it("fuseBoom is true only at the spark position", async () => {
    await (await h.computeBoom(3, 3)).wait();
    let hd = await h.lastBoom();
    expect(Boolean((await fhevm.publicDecrypt([hd])).clearValues[hd])).to.eq(true);
    await (await h.computeBoom(3, 2)).wait();
    hd = await h.lastBoom();
    expect(Boolean((await fhevm.publicDecrypt([hd])).clearValues[hd])).to.eq(false);
  });

  it("grant() gives decrypt rights to the grantee only", async () => {
    await (await h.setCards([2, 3])).wait();
    await (await h.grantAll(bob.address)).wait();
    const [c] = await h.allCards();
    expect(await canDecrypt(c, addr, bob)).to.eq(true);
    expect(await canDecrypt(c, addr, carol)).to.eq(false);
  });

  it("a flipped cleartext fails KMS verification", async () => {
    await (await h.setCards([1, 2])).wait();
    await (await h.computeLie(1)).wait();
    const handle = await h.lastLie();
    const r = await fhevm.publicDecrypt([handle]);
    const real = Boolean(r.clearValues[handle]);
    await expect(h.verify(!real, r.decryptionProof)).to.be.reverted;
    await expect(h.verify(real, r.decryptionProof)).to.not.be.reverted;
  });
});
