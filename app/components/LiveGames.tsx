"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAccount, usePublicClient } from "wagmi";
import { spiesAbi } from "@/lib/abi";
import { SPIES_ADDRESS } from "@/lib/contracts";

const PHASE = ["", "Waiting for player", "Deploying armies", "In battle", "Finished"];
const ZERO = "0x0000000000000000000000000000000000000000";

/** The most recent games, read straight from the contract: open lobbies to join, live battles to watch. */
export function LiveGames() {
  const client = usePublicClient();
  const { address } = useAccount();
  const { data } = useQuery({
    queryKey: ["spies", "live"],
    enabled: !!client,
    refetchInterval: 15_000,
    queryFn: async () => {
      const count = Number(await client!.readContract({ address: SPIES_ADDRESS, abi: spiesAbi, functionName: "gameCount" }));
      const ids = Array.from({ length: Math.min(8, count) }, (_, i) => BigInt(count - i));
      const games = await Promise.all(ids.map((id) => client!.readContract({ address: SPIES_ADDRESS, abi: spiesAbi, functionName: "getGame", args: [id] })));
      return { count, games: games.map((g, i) => ({ id: ids[i], g })) };
    },
  });
  if (!data || data.count === 0) return null;
  const me = address?.toLowerCase();
  return (
    <section className="mt-12">
      <div className="flex items-end justify-between">
        <h2 className="font-display text-2xl font-bold tracking-tight">Live on Sepolia</h2>
        <span className="text-xs text-muted">{data.count} games played</span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {data.games.map(({ id, g }) => {
          const phase = Number(g.phase);
          const mine = !!me && (g.players[0].toLowerCase() === me || g.players[1].toLowerCase() === me);
          const open = phase === 1 && !mine;
          return (
            <Link key={id.toString()} href={`/game/${id}`} className="group rounded-xl border border-line bg-surface p-4 transition hover:-translate-y-0.5 hover:border-brass/40">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono text-muted">#{id.toString()}</span>
                <span className={phase === 3 ? "text-win" : phase === 1 ? "text-brass" : "text-muted"}>● {PHASE[phase]}</span>
              </div>
              <p className="mt-2 font-semibold">{g.vsBot ? "Player vs Computer" : "Player vs Player"}</p>
              <p className="mt-1 text-xs text-muted">
                {Number(g.moves)} moves{g.sponsor !== ZERO ? " · 🎁 sponsored" : ""}
              </p>
              <p className="mt-3 text-sm font-semibold text-brass group-hover:underline">{mine ? "Resume →" : open ? "Join →" : phase === 4 ? "Replay & verify →" : "Watch →"}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
