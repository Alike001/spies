"use client";

import { useEffect, useRef } from "react";
import { FlatPiece } from "./FlatPiece";
import { RANKS, rankName, Verdict } from "@/lib/game";
import { squareName } from "@/lib/practice";

export type MoveRow = { side: 0 | 1; from: number; to: number; verdict?: number; tx?: string };

const verdictMark = (v: number | undefined, side: 0 | 1, me: 0 | 1 | null) => {
  if (v === undefined) return null;
  if (v === Verdict.BothFall) return { t: "=", c: "text-muted", title: "Both fell" };
  const attackerWon = v === Verdict.AttackerWins || v === Verdict.FlagCaptured;
  const good = me === null ? attackerWon : (side === me) === attackerWon;
  const t = v === Verdict.FlagCaptured ? "⚑" : attackerWon ? "✓" : "✗";
  return { t, c: good ? "text-win" : "text-loss", title: ["Attacker won", "Defender held", "Both fell", "Flag captured", "Attacker's flag lost"][v] };
};

/** Chess-style score sheet: numbered rows with Gold and Steel moves; × marks an attack. */
export function MoveList({ moves, me, names = ["Gold", "Steel"], explorer }: { moves: MoveRow[]; me: 0 | 1 | null; names?: [string, string]; explorer?: (tx: string) => string }) {
  const end = useRef<HTMLDivElement>(null);
  // Keep the latest move in view by scrolling the list itself, never the page.
  useEffect(() => {
    const box = end.current?.parentElement;
    if (box) box.scrollTop = box.scrollHeight;
  }, [moves.length]);
  const rows: [MoveRow | undefined, MoveRow | undefined][] = [];
  for (const m of moves) {
    if (m.side === 0 || rows.length === 0 || rows[rows.length - 1][1]) rows.push(m.side === 0 ? [m, undefined] : [undefined, m]);
    else rows[rows.length - 1][1] = m;
  }
  const cell = (m?: MoveRow) => {
    if (!m) return <span className="text-muted/40">·</span>;
    const mark = verdictMark(m.verdict, m.side, me);
    const text = `${squareName(m.from)}${m.verdict === undefined ? "–" : "×"}${squareName(m.to)}`;
    const inner = <><span className="font-mono">{text}</span>{mark && <span title={mark.title} className={`ml-1 font-bold ${mark.c}`}>{mark.t}</span>}</>;
    return m.tx && explorer ? <a href={explorer(m.tx)} target="_blank" rel="noreferrer" className="whitespace-nowrap hover:text-brass">{inner}</a> : <span className="whitespace-nowrap">{inner}</span>;
  };
  return (
    <section className="rounded-xl border border-line bg-surface p-5" data-tour="moves">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-xl text-[#f4ecdb]">Moves</h2>
        <span className="text-[10px] uppercase tracking-widest text-muted">{moves.length} played</span>
      </div>
      <div className="mt-3 grid grid-cols-[2rem_1fr_1fr] gap-x-2 border-b border-line pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
        <span>#</span><span className="text-brass">{names[0]}</span><span className="text-steel">{names[1]}</span>
      </div>
      <div className="max-h-56 overflow-auto pr-1 text-xs">
        {rows.length === 0 ? <p className="py-3 text-muted">No moves yet. Gold moves first.</p> : rows.map((r, i) => (
          <div key={i} className={`grid grid-cols-[2rem_1fr_1fr] gap-x-2 py-1 ${i % 2 ? "bg-white/[.02]" : ""}`}>
            <span className="text-muted">{i + 1}.</span>{cell(r[0])}{cell(r[1])}
          </div>
        ))}
        <div ref={end} />
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-muted">Squares are named like chess: files a–i, ranks 1–8. × is an attack: ✓ won, ✗ lost, = both fell, ⚑ flag.</p>
    </section>
  );
}

/** Fallen pieces per army. A rank of `undefined` is still sealed. */
export function FallenPieces({ groups }: { groups: { label: string; ranks: (number | undefined)[] }[] }) {
  return <section className="rounded-xl border border-line bg-surface p-5" data-tour="fallen">
    <h2 className="font-serif text-xl text-[#f4ecdb]">Fallen pieces</h2>
    <div className="mt-2 space-y-4">
      {groups.map((group) => <div key={group.label}>
        <div className="mb-2 flex items-center justify-between text-xs"><span className="font-semibold text-muted">{group.label}</span><span className="font-mono text-muted">{group.ranks.length} / 21</span></div>
        {group.ranks.length ? <div className="flex flex-wrap gap-1.5">
          {group.ranks.map((rank, i) => <span key={i} aria-label={rank === undefined ? "Sealed fallen piece" : rankName(rank)} title={rank === undefined ? "Rank sealed until audit" : rankName(rank)} className={`grid h-10 w-9 place-items-center rounded border ${rank === undefined ? "border-steel/30 bg-steel/[.06]" : "border-brass/30 bg-brass/[.06]"}`}><FlatPiece rank={rank} sealed={rank === undefined} /></span>)}
        </div> : <p className="text-xs text-muted/70">None yet</p>}
      </div>)}
    </div>
  </section>;
}

/** Who beats whom, with how many of each rank you still have on the board. */
export function RankGuide({ alive, defaultOpen = false }: { alive: Record<number, number>; defaultOpen?: boolean }) {
  return <details open={defaultOpen} className="group rounded-xl border border-line bg-surface" data-tour="guide">
    <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-serif text-xl text-[#f4ecdb]">Rank guide<span className="text-xs font-normal text-muted group-open:hidden">Show</span></summary>
    <div className="px-5 pb-5">
      <p className="mb-3 text-xs leading-relaxed text-muted">Higher rank wins. Equal ranks both fall. A Spy beats Sergeant and up, but loses to a Private. Anything captures the Flag.</p>
      <ul className="grid gap-1">
        {[...RANKS].reverse().map((r) => <li key={r.rank} className="flex items-center gap-2 text-xs">
          <span className="grid h-7 w-6 place-items-center"><FlatPiece rank={r.rank} /></span>
          <span className="w-12 font-mono font-bold text-brass">{r.short}</span>
          <span className="flex-1 text-text/90">{r.name}</span>
          <span className="font-mono text-muted">{alive[r.rank] ?? 0}/{r.count}</span>
        </li>)}
      </ul>
    </div>
  </details>;
}

/** The "check" of Spies: an enemy piece stands next to your Flag. */
export function FlagAlert({ show }: { show: boolean }) {
  if (!show) return null;
  return <div role="alert" className="mb-3 flex items-center gap-3 rounded-lg border border-loss/50 bg-loss/10 px-4 py-2.5 text-sm font-semibold text-loss">
    <span className="grid h-6 w-6 place-items-center rounded-full bg-loss text-xs text-ink">!</span>
    Your Flag is under threat: an enemy piece is next to it.
  </div>;
}
