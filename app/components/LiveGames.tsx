"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAccount, usePublicClient } from "wagmi";
import { spiesAbi } from "@/lib/abi";
import { SPIES_ADDRESS } from "@/lib/contracts";
import { closedRooms, roomListed } from "@/lib/rooms";

const PHASE = ["", "Waiting for player", "Deploying armies", "In battle", "Finished"];
const ZERO = "0x0000000000000000000000000000000000000000";

/** The most recent games, read straight from the contract: open lobbies to join, live battles to watch. */
export function LiveGames({ limit = 8 }: { limit?: number }) {
  const client = usePublicClient();
  const { address } = useAccount();
  const { data } = useQuery({
    queryKey: ["spies", "live", limit],
    enabled: !!client,
    refetchInterval: 15_000,
    queryFn: async () => {
      const count = Number(await client!.readContract({ address: SPIES_ADDRESS, abi: spiesAbi, functionName: "gameCount" }));
      const ids = Array.from({ length: Math.min(limit, count) }, (_, i) => BigInt(count - i));
      const games = await Promise.all(ids.map((id) => client!.readContract({ address: SPIES_ADDRESS, abi: spiesAbi, functionName: "getGame", args: [id] })));
      return { count, games: games.map((g, i) => ({ id: ids[i], g })) };
    },
  });
  if (!data || data.count === 0) return null;
  const me = address?.toLowerCase();
  const closed = closedRooms();
  // Unjoined friend rooms that were closed or went stale are not worth a row.
  const shown = data.games.filter(({ id, g }) => Number(g.phase) !== 1 || roomListed(id.toString(), Number(g.lastActionAt), Date.now() / 1000, closed));
  return (
    <section id="games" className="mt-10 scroll-mt-24">
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-display text-xl font-bold tracking-tight">From the chain</h2>
        <span className="text-xs text-muted">{data.count} games created on Sepolia</span>
      </div>
      <div className="mt-4 divide-y divide-line border-y border-line">
        {shown.map(({ id, g }) => {
          const phase = Number(g.phase);
          const mine = !!me && (g.players[0].toLowerCase() === me || g.players[1].toLowerCase() === me);
          const open = phase === 1 && !mine;
          return (
            <Link key={id.toString()} href={`/game/${id}`} className="group grid grid-cols-[3rem_1fr_auto] items-center gap-3 py-4 transition hover:bg-white/[.025] sm:grid-cols-[4rem_1.4fr_1fr_5rem_9rem] sm:px-3">
              <span className="font-mono text-sm font-semibold text-brass">#{id.toString()}</span>
              <span className="text-sm font-semibold">{g.vsBot ? "Against the computer" : "Two-player match"}</span>
              <span className={`hidden text-xs sm:block ${phase === 3 ? "text-win" : phase === 1 ? "text-brass" : "text-muted"}`}><span aria-hidden="true">● </span>{PHASE[phase]}</span>
              <span className="hidden text-xs text-muted sm:block">{Number(g.moves)} moves</span>
              <span className="text-right text-xs font-bold text-steel group-hover:text-brass">{mine ? "Resume →" : open ? "Join →" : phase === 4 ? "Replay & verify →" : "Watch →"}</span>
              <span className="col-start-2 text-xs text-muted sm:hidden">{PHASE[phase]} · {Number(g.moves)} moves{g.sponsor !== ZERO ? " · Sponsored" : ""}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
