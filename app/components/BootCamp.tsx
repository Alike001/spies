"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { type Tile } from "./Board";
import { GameBoard } from "./GameBoard";
import { Stamp } from "./Stamp";
import { judge, sq, Verdict, verdictText, type VerdictCode } from "@/lib/game";
import { play } from "@/lib/sound";

type P = { id: number; sq: number; side: 0 | 1; rank: number };
type Lesson = {
  title: string;
  brief: string;
  pieces: P[];
  mover: number; // piece id to use
  target: number; // square to click
  after: string; // explanation once done
  chain: string; // what the blockchain sees
};

const L: Lesson[] = [
  {
    title: "1. Move",
    brief: "Tap your Captain, then tap the glowing square in front of it. Pieces move one square up, down, left or right.",
    pieces: [
      { id: 1, sq: sq(2, 4), side: 0, rank: 6 },
      { id: 2, sq: sq(1, 3), side: 0, rank: 2 },
      { id: 3, sq: sq(1, 5), side: 0, rank: 0 },
      { id: 9, sq: sq(5, 4), side: 1, rank: 2 },
      { id: 10, sq: sq(6, 2), side: 1, rank: 9 },
      { id: 11, sq: sq(6, 6), side: 1, rank: 1 },
    ],
    mover: 1,
    target: sq(3, 4),
    after: "Everyone can see where your Captain went. Nobody can see that it is a Captain.",
    chain: "Piece #1 → square 31. rank = 0x8f3a…c21e (encrypted, euint8)",
  },
  {
    title: "2. Attack",
    brief: "An enemy piece is right ahead. You don't know what it is. Step onto it to attack.",
    pieces: [
      { id: 1, sq: sq(3, 4), side: 0, rank: 6 },
      { id: 2, sq: sq(1, 3), side: 0, rank: 2 },
      { id: 9, sq: sq(4, 4), side: 1, rank: 2 },
      { id: 10, sq: sq(6, 2), side: 1, rank: 9 },
    ],
    mover: 1,
    target: sq(4, 4),
    after: "The blockchain compared two encrypted ranks and announced only the result. During a real match you would not learn what you beat. (Here: a Private.)",
    chain: "FHE.gt(0x8f3a…, 0x41d0…) → verdict 0xa9e2… → KMS-signed: ATTACKER WINS",
  },
  {
    title: "3. The Spy",
    brief: "Your Spy is weak against Privates but deadly against officers. That hidden piece is the enemy's 5-star general. Strike!",
    pieces: [
      { id: 4, sq: sq(4, 2), side: 0, rank: 1 },
      { id: 1, sq: sq(4, 4), side: 0, rank: 6 },
      { id: 10, sq: sq(5, 2), side: 1, rank: 14 },
      { id: 12, sq: sq(6, 5), side: 1, rank: 4 },
    ],
    mover: 4,
    target: sq(5, 2),
    after: "A Spy beats every rank from Sergeant up, even the 5-star general. But a Private beats a Spy, so keep your Spies hidden.",
    chain: "spySnipes = (a == 1) AND (d ≥ 3): computed on ciphertexts, never decrypted",
  },
  {
    title: "4. Capture the Flag",
    brief: "Your Major has reached the enemy's back row. The piece in the corner is their Flag. Take it to win.",
    pieces: [
      { id: 5, sq: sq(6, 7), side: 0, rank: 7 },
      { id: 4, sq: sq(5, 2), side: 0, rank: 1 },
      { id: 13, sq: sq(7, 7), side: 1, rank: 0 },
      { id: 14, sq: sq(7, 5), side: 1, rank: 3 },
    ],
    mover: 5,
    target: sq(7, 7),
    after: "Flag captured: game over. You can also win by sneaking your own Flag to the far row.",
    chain: "verdict = FLAG_CAPTURED → Finished(winner = you). A sponsored cUSDT prize would be paid now.",
  },
  {
    title: "5. Read the referee",
    brief: "Try one more clash. In a live game, watch the feed move from encrypted comparison to KMS proof to the confirmed result.",
    pieces: [
      { id: 6, sq: sq(3, 4), side: 0, rank: 6 },
      { id: 15, sq: sq(4, 4), side: 1, rank: 2 },
      { id: 16, sq: sq(6, 2), side: 1, rank: 1 },
    ],
    mover: 6,
    target: sq(4, 4),
    after: "In a real match, the feed shows when the encrypted verdict is ready, when its KMS proof arrives, and when the settlement transaction confirms. Only then does the board update.",
    chain: "Practice example: FHE verdict → KMS-signed decryption → signature checked on-chain → board updates.",
  },
];

export function BootCamp() {
  const [i, setI] = useState(0);
  const lesson = L[i];
  const [pieces, setPieces] = useState<P[]>(lesson.pieces);
  const [selected, setSelected] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  const [stamp, setStamp] = useState<{ text: string; tone: "win" | "loss" | "neutral" } | null>(null);
  const [revealed, setRevealed] = useState<Record<number, number>>({});

  const tiles = useMemo(() => {
    const t: Record<number, Tile> = {};
    for (const p of pieces)
      t[p.sq] = p.side === 0 ? { kind: "mine", piece: p.id, rank: p.rank } : { kind: "enemy", piece: p.id, revealed: revealed[p.id] };
    return t;
  }, [pieces, revealed]);

  const mover = pieces.find((p) => p.id === lesson.mover);
  const targets = new Set<number>(!done && selected === lesson.mover ? [lesson.target] : []);

  function go(n: number) {
    setI(n);
    setPieces(L[n].pieces);
    setSelected(null);
    setDone(false);
    setStamp(null);
    setRevealed({});
  }

  function onSquare(s: number) {
    if (done) return;
    if (mover && s === mover.sq) {
      play("tap");
      return setSelected(lesson.mover);
    }
    if (selected !== lesson.mover || s !== lesson.target || !mover) return;
    const enemy = pieces.find((p) => p.sq === s && p.side === 1);
    if (!enemy) {
      play("move");
      setPieces(pieces.map((p) => (p.id === mover.id ? { ...p, sq: s } : p)));
      setDone(true);
      return;
    }
    play("clash");
    const v: VerdictCode = judge(mover.rank, enemy.rank);
    setTimeout(() => {
      const win = v === Verdict.AttackerWins || v === Verdict.FlagCaptured;
      play(win ? "win" : "loss");
      setStamp({ text: verdictText(v, "attacker"), tone: win ? "win" : "loss" });
      setRevealed({ [enemy.id]: enemy.rank });
      setPieces((ps) => ps.filter((p) => p.id !== enemy.id).map((p) => (p.id === mover.id ? { ...p, sq: s } : p)));
      setDone(true);
      if (i === L.length - 1) localStorage.setItem("spies.bootcamp", "done");
      setTimeout(() => setStamp(null), 1800);
    }, 650);
    setSelected(null);
  }

  const last = i === L.length - 1;

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-brass">Boot Camp · free · no wallet</p>
          <h1 className="font-display text-4xl font-extrabold tracking-tight">Learn Spies in five quick lessons</h1>
        </div>
        <div className="flex gap-1.5" aria-label="Progress">
          {L.map((l, n) => (
            <button
              key={l.title}
              onClick={() => go(n)}
              className={`h-2 w-10 rounded-full transition ${n < i ? "bg-brass" : n === i ? "bg-brass/60" : "bg-raised"}`}
              aria-label={l.title}
            />
          ))}
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative">
          <GameBoard tiles={tiles} perspective={0} selected={selected !== null ? mover?.sq : null} targets={targets} onSquare={onSquare} />
          <Stamp text={stamp?.text ?? null} tone={stamp?.tone ?? "neutral"} />
        </div>
        <aside className="space-y-4">
          <motion.section key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-brass/40 bg-surface p-5">
            <h2 className="font-display text-2xl font-bold">{lesson.title}</h2>
            <p className="mt-2 text-muted">{done ? lesson.after : lesson.brief}</p>
            {done && (
              <div className="mt-4 rounded-md border border-line bg-ink/70 p-3 font-mono text-[11px] leading-relaxed text-steel">
                <span className="mb-1 block font-sans text-[10px] uppercase tracking-widest text-muted">Illustrative chain view · practice only</span>
                {lesson.chain}
              </div>
            )}
            {done && !last && (
              <button onClick={() => go(i + 1)} className="mt-4 w-full rounded-md bg-brass px-4 py-2.5 font-semibold text-ink">
                Next lesson →
              </button>
            )}
            {done && last && (
              <div className="mt-4 space-y-2">
                <p className="font-semibold text-win">Boot Camp complete</p>
                <Link href="/play" className="block rounded-md bg-brass px-4 py-2.5 text-center font-semibold text-ink">
                  Play for real on Sepolia
                </Link>
                <Link href="/docs" className="block rounded-md border border-line px-4 py-2.5 text-center text-sm">
                  How the referee works
                </Link>
              </div>
            )}
          </motion.section>
          <section className="rounded-xl border border-line bg-surface p-5 text-sm">
            <h3 className="font-display text-lg font-bold">Keep these in mind</h3>
            <ul className="mt-3 divide-y divide-line text-xs leading-relaxed text-muted">
              <li className="py-2">Higher rank beats lower rank. Equal ranks both fall.</li>
              <li className="py-2">A Spy beats officers, but a Private beats a Spy.</li>
              <li className="py-2">Any piece captures the Flag.</li>
            </ul>
            <Link href="/docs#rules" className="mt-3 inline-block text-xs font-bold text-brass underline-offset-4 hover:underline">See all 15 ranks ↗</Link>
          </section>
          <p className="text-center text-xs text-muted">
            Practice runs in your browser. Real games run on Ethereum Sepolia.
          </p>
        </aside>
      </div>
    </main>
  );
}
