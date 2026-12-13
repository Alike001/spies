/**
 * Plays a real game of Spies vs the computer on Sepolia and times every step.
 * Usage: npx hardhat run scripts/play-round.ts --network sepolia
 */
import { ethers, fhevm, deployments } from "hardhat";
import { FhevmType } from "@fhevm/hardhat-plugin";

const LEGAL = [0, 1, 1, 2, 2, 2, 2, 2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
const SIDE0 = [...Array(18).keys(), 18, 19, 20];
const TX = (h: string) => `https://sepolia.etherscan.io/tx/${h}`;
const timings: Record<string, number[]> = {};
const t0 = () => Date.now();
const lap = (k: string, s: number) => ((timings[k] ||= []).push((Date.now() - s) / 1000), (Date.now() - s) / 1000);

async function retry<T>(fn: () => Promise<T>, label: string, tries = 40, waitMs = 3000): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn();
    } catch (e: any) {
      if (i >= tries) throw e;
      if (i % 5 === 0) console.log(`   … waiting for ${label} (${String(e?.message ?? e).slice(0, 80)})`);
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
}

async function publicDecrypt(handles: string[], label: string) {
  return retry(() => fhevm.publicDecrypt(handles), label);
}

async function main() {
  await fhevm.initializeCLIApi();
  const [me] = await ethers.getSigners();
  const addr = (await deployments.get("SpiesGame")).address;
  const game: any = await ethers.getContractAt("SpiesGame", addr);
  console.log(`SpiesGame ${addr}  player ${me.address}`);
  const parse = (rc: any, name: string) =>
    rc.logs.map((l: any) => { try { return game.interface.parseLog(l); } catch { return null; } }).filter((p: any) => p?.name === name).map((p: any) => p.args);

  // The computer's reply depends on block randomness, so estimates can differ from execution: add headroom.
  const GAS = { gasLimit: 3_000_000 };
  const argv = process.env.GAME_ID ? BigInt(process.env.GAME_ID) : 0n;
  let s = t0();
  let rc: any;
  let id: bigint;
  if (argv > 0n) {
    id = argv;
    console.log(`resuming game ${id}`);
  } else {
  rc = await (await game.createGame(true)).wait();
  id = parse(rc, "GameCreated")[0].id as bigint;
  console.log(`1. createGame(vsBot) id=${id}  ${lap("createGame (bot army, FHE random)", s)}s  ${TX(rc.hash)}`);
  }
  if (!(await game.getGame(id)).sealed_[0]) {

  s = t0();
  const ranks = [...LEGAL].sort(() => Math.random() - 0.5);
  const inp = fhevm.createEncryptedInput(addr, me.address);
  ranks.forEach((r) => inp.add8(r));
  // The testnet relayer is sometimes slow or drops the connection: retry like the app does.
  const enc = await retry(() => inp.encrypt(), "relayer encrypt", 5, 5000);
  console.log(`2. encrypt army (client + relayer)  ${lap("encrypt 21 ranks", s)}s`);

  s = t0();
  rc = await (await game.sealArmy(id, SIDE0, enc.handles, enc.inputProof)).wait();
  console.log(`3. sealArmy  ${lap("sealArmy tx", s)}s  ${TX(rc.hash)}`);

  s = t0();
  const okH = (await game.getGame(id)).armyOk[0];
  const ok = await publicDecrypt([okH], "Army Proof decrypt");
  const legal = Boolean(ok.clearValues[okH]);
  console.log(`4. Army Proof public decrypt → legal=${legal}  ${lap("Army Proof public decrypt", s)}s`);
  s = t0();
  rc = await (await game.proveArmy(id, 0, legal, ok.decryptionProof)).wait();
  console.log(`5. proveArmy  ${lap("proveArmy tx", s)}s  ${TX(rc.hash)}`);

  }
  s = t0();
  const pieces0 = await game.getPieces(id);
  const mine = await retry(() => fhevm.userDecryptEuint(FhevmType.euint8, pieces0[0].rank, addr, me), "user decrypt");
  console.log(`6. user-decrypt own rank (piece 0 = ${mine})  ${lap("user decrypt own rank", s)}s`);

  let battles = 0;
  for (let turn = 0; turn < 30 && battles < 2; turn++) {
    const g = await game.getGame(id);
    if (g.phase === 4n) break;
    if (g.battlePending) {
      s = t0();
      const v = await publicDecrypt([g.verdict], "battle verdict");
      const verdict = Number(v.clearValues[g.verdict]);
      lap("battle verdict public decrypt", s);
      s = t0();
      rc = await (await game.resolveBattle(id, verdict, v.decryptionProof, GAS)).wait();
      lap("resolveBattle tx (+bot reply)", s);
      battles++;
      console.log(`   ⚔ battle ${battles}: verdict=${["ATTACKER WINS", "DEFENDER WINS", "BOTH FALL", "FLAG CAPTURED", "ATTACKER FLAG LOST"][verdict]}  ${TX(rc.hash)}`);
      continue;
    }
    const pieces = await game.getPieces(id);
    const board = await game.getBoard(id);
    const order = [...Array(21).keys()].filter((k) => pieces[k].alive).sort((x, y) => Number(pieces[y].square) - Number(pieces[x].square));
    let moved = false;
    for (const k of order) {
      const sq = Number(pieces[k].square);
      for (const t of [sq + 9, sq % 9 < 8 ? sq + 1 : -1, sq % 9 > 0 ? sq - 1 : -1]) {
        if (t < 0 || t >= 72) continue;
        const occ = Number(board[t]);
        if (occ !== 0 && occ - 1 < 21) continue;
        s = t0();
        rc = await (await game.move(id, k, t, GAS)).wait();
        lap("move tx (+bot reply)", s);
        console.log(`   move piece ${k} ${sq}→${t}  ${TX(rc.hash)}`);
        moved = true;
        break;
      }
      if (moved) break;
    }
    if (!moved) break;
  }

  console.log("\n=== Sepolia timings (seconds) ===");
  for (const [k, v] of Object.entries(timings)) {
    const sorted = [...v].sort((a, b) => a - b);
    console.log(`${k.padEnd(36)} n=${v.length}  median=${sorted[Math.floor(sorted.length / 2)].toFixed(1)}  max=${sorted[sorted.length - 1].toFixed(1)}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
