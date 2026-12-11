"use client";

import { useQuery } from "@tanstack/react-query";
import { parseAbiItem } from "viem";
import { SPIES_ADDRESS, DEPLOY_BLOCK } from "@/lib/contracts";
import { logsClient } from "./useBattles";
import type { MoveRow } from "@/components/GamePanels";

const moved = parseAbiItem("event Moved(uint256 indexed id, uint8 side, uint8 piece, uint8 from, uint8 to)");
const resolved = parseAbiItem("event BattleResolved(uint256 indexed id, uint8 attacker, uint8 defender, uint8 verdict)");

/** The game's score sheet from chain logs: every move, with the signed verdict attached to attacks. */
export function useMoves(id: bigint, moves: number | undefined, battlePending?: boolean) {
  return useQuery({
    queryKey: ["spies", "moves", id.toString(), moves, battlePending],
    enabled: moves !== undefined && moves > 0,
    staleTime: 10_000,
    queryFn: async () => {
      const latest = await logsClient.getBlockNumber();
      type L = { kind: "move" | "battle"; block: bigint; index: number; args: Record<string, unknown>; tx: `0x${string}` };
      const all: L[] = [];
      const STEP = 40_000n;
      for (let from = DEPLOY_BLOCK; from <= latest; from += STEP) {
        const to = from + STEP - 1n > latest ? latest : from + STEP - 1n;
        const [m, b] = await Promise.all([
          logsClient.getLogs({ address: SPIES_ADDRESS, event: moved, args: { id }, fromBlock: from, toBlock: to }),
          logsClient.getLogs({ address: SPIES_ADDRESS, event: resolved, args: { id }, fromBlock: from, toBlock: to }),
        ]);
        for (const l of m) all.push({ kind: "move", block: l.blockNumber!, index: l.logIndex!, args: l.args, tx: l.transactionHash! });
        for (const l of b) all.push({ kind: "battle", block: l.blockNumber!, index: l.logIndex!, args: l.args, tx: l.transactionHash! });
      }
      all.sort((x, y) => (x.block === y.block ? x.index - y.index : x.block < y.block ? -1 : 1));
      const rows: (MoveRow & { piece: number })[] = [];
      for (const l of all) {
        if (l.kind === "move") rows.push({ side: Number(l.args.side) as 0 | 1, piece: Number(l.args.piece), from: Number(l.args.from), to: Number(l.args.to), tx: l.tx });
        else {
          // A verdict belongs to the latest attack by that piece that has none yet.
          const row = [...rows].reverse().find((r) => r.piece === Number(l.args.attacker) && r.verdict === undefined);
          if (row) row.verdict = Number(l.args.verdict);
        }
      }
      return rows;
    },
  });
}
