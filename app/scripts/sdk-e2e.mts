/**
 * Exercises the app's exact Zama SDK path from Node against Sepolia:
 * createGame(vsBot) → sdk.encrypt 21 euint8 → sealArmy → decryptPublicValues(Army Proof) → proveArmy.
 * Usage: PRIVATE_KEY=0x... node --experimental-strip-types scripts/sdk-e2e.mts
 */
import { createPublicClient, createWalletClient, http, decodeEventLog, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { sepolia } from "viem/chains";
import { ZamaSDK } from "@zama-fhe/sdk";
import { createConfig } from "@zama-fhe/sdk/viem";
import { node, sepolia as sepoliaFhe } from "@zama-fhe/sdk/node";
import { spiesAbi } from "../lib/abi.ts";
import { randomSetup } from "../lib/game.ts";

const SPIES = "0x6E5f4a92783996fFFF2eBFF1750c587D3B7144dF" as const;
const RPC = process.env.RPC || "https://ethereum-sepolia-rpc.publicnode.com";
const account = privateKeyToAccount(process.env.PRIVATE_KEY as Hex);
const publicClient = createPublicClient({ chain: sepolia, transport: http(RPC) });
const walletClient = createWalletClient({ account, chain: sepolia, transport: http(RPC) });
const sdk = new ZamaSDK(createConfig({ chains: [sepoliaFhe], publicClient, walletClient, relayers: { [sepoliaFhe.id]: node() } } as never));
const t = () => performance.now();
const secs = (s: number) => ((performance.now() - s) / 1000).toFixed(1) + "s";

async function retry<T>(f: () => Promise<T>, n = 8): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await f(); } catch (e) { if (i >= n) throw e; console.log("  retry:", String((e as Error).message).slice(0, 90)); await new Promise((r) => setTimeout(r, 4000)); }
  }
}

let s = t();
let hash = await walletClient.writeContract({ address: SPIES, abi: spiesAbi, functionName: "createGame", args: [true], gas: 14_000_000n });
let rc = await publicClient.waitForTransactionReceipt({ hash });
if (rc.status !== "success") throw new Error("createGame reverted " + hash);
const id = rc.logs.map((l) => { try { return decodeEventLog({ abi: spiesAbi, data: l.data, topics: l.topics }); } catch { return null; } })
  .find((e) => e?.eventName === "GameCreated")!.args as { id: bigint };
console.log(`createGame → #${id.id} ${secs(s)}`);

const { squares, ranks } = randomSetup(0);
s = t();
const enc = await retry(() => sdk.encrypt({ values: ranks.map((r) => ({ value: BigInt(r), type: "euint8" as const })), contractAddress: SPIES, userAddress: account.address }));
console.log(`sdk.encrypt 21 ranks ${secs(s)}  handles=${enc.encryptedValues.length}`);

s = t();
hash = await walletClient.writeContract({ address: SPIES, abi: spiesAbi, functionName: "sealArmy", args: [id.id, squares, enc.encryptedValues as Hex[], enc.inputProof] });
rc = await publicClient.waitForTransactionReceipt({ hash });
console.log(`sealArmy ${rc.status} gas=${rc.gasUsed} ${secs(s)}`);

const g = await publicClient.readContract({ address: SPIES, abi: spiesAbi, functionName: "getGame", args: [id.id] });
const h = g.armyOk[0] as Hex;
s = t();
const r = await retry(() => sdk.decryption.decryptPublicValues([h]));
const legal = Boolean(r.clearValues[h]);
console.log(`decryptPublicValues(Army Proof) legal=${legal} ${secs(s)}`);

s = t();
hash = await walletClient.writeContract({ address: SPIES, abi: spiesAbi, functionName: "proveArmy", args: [id.id, 0, legal, r.decryptionProof] });
rc = await publicClient.waitForTransactionReceipt({ hash });
const after = await publicClient.readContract({ address: SPIES, abi: spiesAbi, functionName: "getGame", args: [id.id] });
console.log(`proveArmy ${rc.status} ${secs(s)} → phase=${after.phase} (3 = Playing)`);
process.exit(0);
