"use client";

import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { parseAbiItem } from "viem";
import { SPIES_ADDRESS, DEPLOY_BLOCK } from "@/lib/contracts";

const resolved = parseAbiItem("event BattleResolved(uint256 indexed id, uint8 attacker, uint8 defender, uint8 verdict)");

export type BattleLog = { attacker: number; defender: number; verdict: number; tx: `0x${string}`; block: bigint };

/** Every battle verdict for a game, straight from chain logs (chunked to respect public RPC range limits). */
export function useBattles(id: bigint, moves: number | undefined) {
  const client = usePublicClient();
  return useQuery({
    queryKey: ["spies", "battles", id.toString(), moves],
    enabled: !!client && moves !== undefined,
    staleTime: 10_000,
    queryFn: async () => {
      const latest = await client!.getBlockNumber();
      const out: BattleLog[] = [];
      const STEP = 40_000n;
      for (let from = DEPLOY_BLOCK; from <= latest; from += STEP) {
        const to = from + STEP - 1n > latest ? latest : from + STEP - 1n;
        const logs = await client!.getLogs({ address: SPIES_ADDRESS, event: resolved, args: { id }, fromBlock: from, toBlock: to });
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
