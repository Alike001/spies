"use client";

import { useEffect } from "react";
import { judge, rankName } from "@/lib/game";
import type { ReplayFrame } from "@/lib/replay";
import { explorerTx } from "@/lib/contracts";
import { squareName } from "@/lib/practice";

const VERDICTS = ["attacker wins", "defender wins", "both fall", "Flag captured", "attacking Flag lost"];

/** Step through a finished game with every rank unmasked. Each battle is re-judged against its signed verdict. */
export function ReplayBar({ frames, at, setAt, playing, setPlaying, ranks, names, hold }: {
  frames: ReplayFrame[];
  at: number;
  setAt: (n: number) => void;
  playing: boolean;
  setPlaying: (on: boolean) => void;
  ranks: Record<number, number>;
  names: [string, string];
  /** Pause autoplay while the audited ranks are still being decrypted. */
  hold?: boolean;
}) {
  const last = frames.length - 1;
  useEffect(() => {
    if (!playing || hold) return;
    if (at >= last) { setPlaying(false); return; }
    const t = setTimeout(() => setAt(at + 1), frames[at + 1]?.fell.length ? 1600 : 800);
    return () => clearTimeout(t);
  }, [playing, hold, at, last, frames, setAt, setPlaying]);

  const f = frames[at];
  const m = f.move;
  let caption = "Opening position. Both armies as they were sealed.";
  let check: boolean | null = null;
  if (m) {
    const who = names[m.side];
    const r = ranks[m.piece];
    caption = `${at}. ${who}: ${r !== undefined ? rankName(r) : "piece"} ${squareName(m.from)}–${squareName(m.to)}`;
    if (m.verdict !== undefined) {
      const prev = frames[at - 1];
      const defender = Object.keys(prev.squares).map(Number).find((p) => p !== m.piece && prev.squares[p] === m.to);
      const dr = defender !== undefined ? ranks[defender] : undefined;
      caption += ` attacks ${dr !== undefined ? rankName(dr) : "a piece"}: ${VERDICTS[m.verdict]}`;
      if (r !== undefined && dr !== undefined) check = judge(r, dr) === m.verdict;
    }
  }
  const btn = "grid h-8 w-8 place-items-center rounded-full border border-white/10 text-sm text-text hover:border-brass disabled:opacity-30";
  return (
    <div className="mb-2 rounded-xl border border-brass/40 bg-brass/[.05] px-3 py-2">
      <div className="flex items-center gap-2">
        <button aria-label="First move" className={btn} disabled={at === 0} onClick={() => { setPlaying(false); setAt(0); }}>⏮</button>
        <button aria-label="Previous move" className={btn} disabled={at === 0} onClick={() => { setPlaying(false); setAt(at - 1); }}>◀</button>
        <button aria-label={playing ? "Pause" : "Play"} className="h-8 rounded-full bg-brass px-4 text-xs font-bold text-ink hover:bg-[#ffe055]" onClick={() => { if (at >= last) setAt(0); setPlaying(!playing); }}>{playing ? "Pause" : at >= last ? "Replay" : "Play"}</button>
        <button aria-label="Next move" className={btn} disabled={at >= last} onClick={() => { setPlaying(false); setAt(at + 1); }}>▶</button>
        <button aria-label="Last move" className={btn} disabled={at >= last} onClick={() => { setPlaying(false); setAt(last); }}>⏭</button>
        <input aria-label="Replay position" type="range" min={0} max={last} value={at} onChange={(e) => { setPlaying(false); setAt(Number(e.target.value)); }} className="mx-2 min-w-0 flex-1 accent-[#ffd208]" />
        <span className="font-mono text-[11px] text-muted">{at}/{last}</span>
      </div>
      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-[#f4ecdb]">
        <span>{caption}</span>
        {check !== null && <span className={check ? "font-bold text-win" : "font-bold text-loss"}>{check ? "✓ matches the signed verdict" : "✗ does not match"}</span>}
        {hold && <span className="animate-pulse text-steel">Unmasking ranks with Zama&apos;s KMS…</span>}
        {m?.tx && <a href={explorerTx(m.tx)} target="_blank" rel="noreferrer" className="text-steel hover:underline">tx →</a>}
      </p>
    </div>
  );
}
