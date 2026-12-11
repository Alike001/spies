"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Tile } from "./Board";

const BoardScene = dynamic(() => import("./three/BoardScene"), {
  ssr: false,
  loading: () => <div className="aspect-[9/7] animate-pulse rounded-xl bg-[#121416]" aria-label="Preparing the board illustration" />,
});

const TILES: Record<number, Tile> = {
  0: { kind: "mine", piece: 0, rank: 0 },
  2: { kind: "mine", piece: 1, rank: 2 },
  4: { kind: "mine", piece: 2, rank: 11 },
  6: { kind: "mine", piece: 3, rank: 3 },
  8: { kind: "mine", piece: 4, rank: 1 },
  10: { kind: "mine", piece: 5, rank: 5 },
  12: { kind: "mine", piece: 6, rank: 2 },
  14: { kind: "mine", piece: 7, rank: 9 },
  16: { kind: "mine", piece: 8, rank: 2 },
  19: { kind: "mine", piece: 9, rank: 1 },
  21: { kind: "mine", piece: 10, rank: 14 },
  23: { kind: "mine", piece: 11, rank: 6 },
  25: { kind: "mine", piece: 12, rank: 2 },
  48: { kind: "enemy", piece: 21 },
  50: { kind: "enemy", piece: 22 },
  54: { kind: "enemy", piece: 23 },
  56: { kind: "enemy", piece: 24 },
  58: { kind: "enemy", piece: 25 },
  60: { kind: "enemy", piece: 26 },
  63: { kind: "enemy", piece: 27 },
  65: { kind: "enemy", piece: 28 },
  67: { kind: "enemy", piece: 29 },
  69: { kind: "enemy", piece: 30 },
  71: { kind: "enemy", piece: 31 },
};

const BEATS = [
  { number: "01", title: "Deploy", detail: "Only you know your army." },
  { number: "02", title: "Clash", detail: "The encrypted ranks decide." },
  { number: "03", title: "Verify", detail: "The signed result can be audited." },
];

/** An explicitly illustrative state of the actual 3D game board. */
export function HeroBoard() {
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setBeat((current) => (current + 1) % BEATS.length), 3200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="hero-board relative min-w-0 overflow-hidden rounded-xl border border-[#665034] bg-[#0d0f13] shadow-[0_30px_90px_rgba(0,0,0,.55)]">
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 bg-gradient-to-b from-[#0b0c10] to-transparent px-4 pb-8 pt-4 text-[10px] font-bold uppercase tracking-[.15em] sm:px-6">
        <span className="text-[#f4e8ca]">The battlefield</span>
        <span className="text-muted">Illustrative view</span>
      </div>
      <BoardScene coordinates={false} tiles={TILES} perspective={0} disabled selected={beat === 1 ? 21 : null} targets={new Set()} flash={new Set()} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-[#0b0c10] via-[#0b0c10]/90 to-transparent px-4 pb-4 pt-16 sm:px-6 sm:pb-6">
        <div className="flex items-end justify-between gap-4">
          <div aria-live="off">
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-brass">{BEATS[beat].number} / {BEATS[beat].title}</p>
            <p className="mt-1 font-display text-lg font-bold text-text sm:text-xl">{BEATS[beat].detail}</p>
          </div>
          <div className="hidden gap-1.5 sm:flex" aria-hidden="true">
            {BEATS.map((item, i) => <span key={item.number} className={`h-1 w-6 rounded-full transition-colors ${i === beat ? "bg-brass" : "bg-white/20"}`} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
