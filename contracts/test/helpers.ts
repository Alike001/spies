import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";

export const JOKER = 4;
export const HCU_GLOBAL_CAP = 10_000_000; // half the protocol per-tx cap (20M)
export const HCU_DEPTH_CAP = 2_000_000;

export async function deployTable(tokenAddr = ethers.ZeroAddress) {
  const table: any = await (await ethers.getContractFactory("DoubtTable")).deploy(tokenAddr);
  return { table, addr: (await table.getAddress()) as string };
}

export async function deployToken() {
  const token: any = await (await ethers.getContractFactory("MockConfidentialToken")).deploy();
  return { token, tokenAddr: (await token.getAddress()) as string };
}

export function idFrom(rc: any, table: any): bigint {
  for (const log of rc.logs) {
    try {
      const p = table.interface.parseLog(log);
      if (p?.name === "TableCreated") return p.args.id;
    } catch {
      /* not ours */
    }
  }
  throw new Error("no TableCreated");
}

export function events(rc: any, table: any, name: string): any[] {
  const out: any[] = [];
  for (const log of rc.logs) {
    try {
      const p = table.interface.parseLog(log);
      if (p?.name === name) out.push(p.args);
    } catch {
      /* not ours */
    }
  }
  return out;
}

export async function decryptHand(table: any, addr: string, id: bigint, seat: number, who: HardhatEthersSigner) {
  const handles: string[] = await table.handOf(id, seat);
  const out: number[] = [];
  for (const h of handles) out.push(Number(await fhevm.userDecryptEuint(FhevmType.euint8, h, addr, who)));
  return out;
}

export async function canDecrypt(handle: string, addr: string, who: HardhatEthersSigner) {
  try {
    await fhevm.userDecryptEuint(FhevmType.euint8, handle, addr, who);
    return true;
  } catch {
    return false;
  }
}

/** Public-decrypts the pending Doubt (lie + boom) and returns the KMS proof. */
export async function doubtResult(table: any, id: bigint) {
  const t = await table.getTable(id);
  const res = await fhevm.publicDecrypt([t.pendingLie, t.pendingBoom]);
  return {
    lie: Boolean(res.clearValues[t.pendingLie as `0x${string}`]),
    boom: Boolean(res.clearValues[t.pendingBoom as `0x${string}`]),
    proof: res.decryptionProof,
  };
}

export async function resolve(table: any, id: bigint, by: HardhatEthersSigner) {
  const r = await doubtResult(table, id);
  const rc = await (await table.connect(by).resolveDoubt(id, r.lie, r.boom, r.proof)).wait();
  return { ...r, rc };
}

/** Starts a 2-human table (alice creator, bob joins). */
export async function humanTable(table: any, a: HardhatEthersSigner, b: HardhatEthersSigner, audit = true) {
  const id = idFrom(await (await table.connect(a).createTable(2, 0, audit)).wait(), table);
  await (await table.connect(b).join(id)).wait();
  await (await table.connect(a).start(id)).wait();
  return id;
}

/** Indexes (desc) of cards to play. mode "truth": only matching/Joker cards. mode "lie": includes a non-matching card. */
export function pick(hand: number[], rank: number, mode: "truth" | "lie", max = 1): number[] | null {
  const ok = hand.map((c, i) => [c, i]).filter(([c]) => c === rank || c === JOKER).map(([, i]) => i);
  const bad = hand.map((c, i) => [c, i]).filter(([c]) => c !== rank && c !== JOKER).map(([, i]) => i);
  const chosen = mode === "truth" ? ok.slice(0, max) : bad.slice(0, 1);
  if (chosen.length === 0) return null;
  return chosen.sort((x, y) => y - x);
}

export function hcuOf(rc: any) {
  const h: any = fhevm.computeTransactionHCU(rc);
  return { global: Number(h.globalHCU), depth: Number(h.maxHCUDepth) };
}
