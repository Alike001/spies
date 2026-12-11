"use client";

import { useQuery } from "@tanstack/react-query";
import { createPublicClient, fallback, http, parseAbiItem } from "viem";
import { sepolia } from "viem/chains";
import { SPIES_ADDRESS, DEPLOY_BLOCK } from "@/lib/contracts";

const resolved = parseAbiItem("event BattleResolved(uint256 indexed id, uint8 attacker, uint8 defender, uint8 verdict)");

// Some public RPCs prune old logs ("pruned history unavailable"), so history reads use an
// archive-capable gateway first and fall back to the app's RPC.
export const logsClient = createPublicClient({
  chain: sepolia,
  transport: fallback([
    http("https://sepolia.gateway.tenderly.co"),
    http(process.env.NEXT_PUBLIC_SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com"),
  ]),
});

export type BattleLog = { attacker: number; defender: number; verdict: number; tx: `0x${string}`; block: bigint };

/** Every battle verdict for a game, straight from chain logs (chunked to respect public RPC range limits). */
export function useBattles(id: bigint, moves: number | undefined) {
  const client = logsClient;
  return useQuery({
    queryKey: ["spies", "battles", id.toString(), moves],
    enabled: moves !== undefined,
    staleTime: 10_000,
    queryFn: async () => {
      const latest = await client.getBlockNumber();
      const out: BattleLog[] = [];
      const STEP = 40_000n;
      for (let from = DEPLOY_BLOCK; from <= latest; from += STEP) {
        const to = from + STEP - 1n > latest ? latest : from + STEP - 1n;
        const logs = await client.getLogs({ address: SPIES_ADDRESS, event: resolved, args: { id }, fromBlock: from, toBlock: to });
        for (const l of logs)
          out.push({
            attacker: Number(l.args.attacker),
            defender: Number(l.args.defender),
            verdict: Number(l.args.verdict),
            tx: l.transactionHash!,
            block: l.blockNumber!,
          });
      }
      return out;
    },
  });
}
