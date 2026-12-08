import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";

export const FLAG = 0, SPY = 1, PVT = 2, SGT = 3, GEN5 = 14;
export const V = { ATTACKER_WINS: 0, DEFENDER_WINS: 1, BOTH_FALL: 2, FLAG_CAPTURED: 3, ATTACKER_FLAG_LOST: 4 };
export const PHASE = { None: 0n, Lobby: 1n, Setup: 2n, Playing: 3n, Finished: 4n };
/** A legal 21-piece army (multiset). */
export const LEGAL = [0, 1, 1, 2, 2, 2, 2, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
export const sq = (row: number, col: number) => row * 9 + col;
/** Side 0 squares: rows 0-1 full + row 2 cols 0..2 */
export const SIDE0 = [...Array(18).keys(), sq(2, 0), sq(2, 1), sq(2, 2)];
/** Side 1 squares: rows 5-7, cols 2..8 (cols 0-1 left empty, so a flag run lane exists) */
export const SIDE1 = [5, 6, 7].flatMap((r) => [2, 3, 4, 5, 6, 7, 8].map((c) => sq(r, c)));

export async function deploy(tokenAddr = ethers.ZeroAddress) {
  const game: any = await (await ethers.getContractFactory("SpiesGame")).deploy(tokenAddr);
  return { game, addr: (await game.getAddress()) as string };
}

export function events(rc: any, c: any, name: string): any[] {
  const out: any[] = [];
  for (const log of rc.logs) {
    try {
      const p = c.interface.parseLog(log);
      if (p?.name === name) out.push(p.args);
    } catch {
      /* not ours */
    }
  }
  return out;
}

export async function create(game: any, s: HardhatEthersSigner, vsBot: boolean) {
  const rc = await (await game.connect(s).createGame(vsBot)).wait();
  return { id: events(rc, game, "GameCreated")[0].id as bigint, rc };
}

export async function seal(game: any, addr: string, id: bigint, s: HardhatEthersSigner, squares: number[], ranks: number[]) {
  const inp = fhevm.createEncryptedInput(addr, s.address);
  ranks.forEach((r) => inp.add8(r));
  const enc = await inp.encrypt();
  return (await game.connect(s).sealArmy(id, squares, enc.handles, enc.inputProof)).wait();
}

export async function prove(game: any, id: bigint, side: number, by: HardhatEthersSigner) {
  const g = await game.getGame(id);
  const h = g.armyOk[side];
  const r = await fhevm.publicDecrypt([h]);
  const legal = Boolean(r.clearValues[h]);
  const rc = await (await game.connect(by).proveArmy(id, side, legal, r.decryptionProof)).wait();
  return { legal, rc, proof: r.decryptionProof };
}

export async function battleVerdict(game: any, id: bigint) {
  const g = await game.getGame(id);
  const r = await fhevm.publicDecrypt([g.verdict]);
  return { verdict: Number(r.clearValues[g.verdict]), proof: r.decryptionProof };
}

export async function resolveBattle(game: any, id: bigint, by: HardhatEthersSigner) {
  const { verdict, proof } = await battleVerdict(game, id);
  const rc = await (await game.connect(by).resolveBattle(id, verdict, proof)).wait();
  return { verdict, rc };
}

/** Human-vs-human game, both armies sealed and proven. Ranks placed in the order given. */
export async function startedPvp(game: any, addr: string, a: HardhatEthersSigner, b: HardhatEthersSigner, r0 = LEGAL, r1 = LEGAL) {
  const { id } = await create(game, a, false);
  await (await game.connect(b).join(id)).wait();
  await seal(game, addr, id, a, SIDE0, r0);
  await seal(game, addr, id, b, SIDE1, r1);
  await prove(game, id, 0, a);
  await prove(game, id, 1, b);
  return id;
}

export async function canDecrypt(handle: string, addr: string, who: HardhatEthersSigner) {
  try {
    await fhevm.userDecryptEuint(FhevmType.euint8, handle, addr, who);
    return true;
  } catch {
    return false;
  }
}

export function hcu(rc: any) {
  const h: any = fhevm.computeTransactionHCU(rc);
  return { global: Number(h.globalHCU), depth: Number(h.maxHCUDepth) };
}
