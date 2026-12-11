"use client";

/** A chess-app style player strip above and below the board. */
export function PlayerBar({ name, sub, active, enemy, activeLabel }: { name: string; sub: string; active: boolean; enemy?: boolean; activeLabel?: string }) {
  return (
    <div className={`flex items-center justify-between rounded-xl border px-3 py-1.5 transition ${active ? (enemy ? "border-steel/50 bg-steel/[.08]" : "border-brass/50 bg-brass/[.08]") : "border-white/5 bg-white/[.02]"}`}>
      <div className="flex items-center gap-3">
        <span className={`grid h-7 w-7 place-items-center rounded-lg font-serif text-sm ${enemy ? "bg-[#1a1d24] text-steel" : "bg-[#efe6d2] text-[#3b2f14]"}`}>{name[0]}</span>
        <div>
          <p className="text-sm font-semibold leading-tight text-[#f4ecdb]">{name}</p>
          <p className="text-[11px] leading-tight text-muted">{sub}</p>
        </div>
      </div>
      {active && <span className={`flex items-center gap-2 text-xs font-semibold ${enemy ? "text-steel" : "text-brass"}`}><span className={`h-2 w-2 animate-pulse rounded-full ${enemy ? "bg-steel" : "bg-brass"}`} />{activeLabel ?? (enemy ? "Thinking" : "Your turn")}</span>}
    </div>
  );
}
