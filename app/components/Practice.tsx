"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import type { Tile } from "./Board";
import { GameBoard } from "./GameBoard";
import { BattleCinematic, type BattleMoment } from "./BattleCinematic";
import { FallenPieces, FlagAlert, MoveList, RankGuide } from "./GamePanels";
import { Tour, useTour, type TourStep } from "./Tour";
import { ARMY, homeSquares, randomSetup, rankName, Verdict, verdictText, type Rank } from "@/lib/game";
import { applyMove, botMove, flagInDanger, newPractice, targetsOf, type PBattle, type PState } from "@/lib/practice";
import { deduce, describe } from "@/lib/intel";
import { loadFormation, saveFormation } from "@/lib/formation";
import { play } from "@/lib/sound";

const fakeHandle = () => `0x${Array.from({ length: 64 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("")}`;
const REASON: Record<string, string> = {
  "flag-captured": "The Flag was captured.",
  "flag-lost": "A Flag attacked and fell.",
  "flag-run": "A Flag reached the far side unopposed.",
  "no-moves": "One army had no moves left.",
  resign: "Resigned.",
};

const SETUP_TOUR: TourStep[] = [
  { target: "board", title: "Your three home rows", body: "This is your side of the battlefield. You play Gold, from the bottom. Tap a figurine, then another square in your home rows to move or swap it." },
  { target: "setup-tools", title: "Arrange fast", body: "Shuffle for a fresh layout, or save a formation you like and reuse it in any game, here or on Sepolia." },
  { target: "start", title: "Start the battle", body: "When your army is ready, start. In a real match this is the moment your ranks get encrypted and sealed on-chain." },
];
const PLAY_TOUR: TourStep[] = [
  { target: "board", title: "The battlefield", body: "Your ivory figurines show their ranks to you. The dark cloaked pieces are the enemy: sealed, identical, unknown. Drag to orbit the board." },
  { target: "turn", title: "Whose move it is", body: "Tap one of your pieces, then a glowing square next to it. Step onto a sealed piece to attack it. Pieces move one square, never diagonally." },
  { target: "ranks", title: "Rank labels", body: "Labels under your pieces help while you learn. Hide them for a cleaner board once you know the silhouettes." },
  { target: "guide", title: "Who beats whom", body: "Higher rank wins, equal ranks both fall. The Spy beats officers but loses to a Private. The guide counts what you still have." },
  { target: "moves", title: "The score sheet", body: "Every move is written down like chess notation. × marks an attack and whether it won." },
  { target: "fallen", title: "Fallen pieces", body: "You know which of yours fell. Theirs stay sealed: you learn only that they lost, never their rank." },
  { target: "real", title: "Then play it for real", body: "On Sepolia the same game runs with encrypted ranks: the blockchain judges every battle and nobody, not even us, can see your army." },
];

type Phase = "setup" | "play" | "over";

export function Practice() {
  const [phase, setPhase] = useState<Phase>("setup");
  // Start from a fixed layout so server and browser render the same thing, then shuffle on mount.
  const [layout, setLayout] = useState<Map<number, Rank>>(() => {
    let x = 42;
    const r = randomSetup(0, () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31));
    return new Map(r.squares.map((s, i) => [s, r.ranks[i]]));
  });
  useEffect(() => {
    const r = randomSetup(0);
    setLayout(new Map(r.squares.map((s, i) => [s, r.ranks[i]])));
  }, []);
  const [picked, setPicked] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [game, setGame] = useState<PState | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [battle, setBattle] = useState<BattleMoment | null>(null);
  const [lastBattle, setLastBattle] = useState<{ text: string; tone: "win" | "loss" | "neutral" } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pending = useRef<{ state: PState; battle: PBattle } | null>(null);
  const setupTour = useTour("practice-setup");
  const playTour = useTour("practice-play", phase === "play");

  const home = useMemo(() => new Set(homeSquares(0)), []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = useCallback((ms: number, fn: () => void) => { timers.current.push(setTimeout(fn, ms)); }, []);

  // ── setup ──
  function onSetupSquare(s: number) {
    if (!home.has(s)) return;
    if (picked === null) {
      if (layout.has(s)) {
        play("tap");
        setPicked(s);
      }
      return;
    }
    if (picked === s) return setPicked(null);
    const next = new Map(layout);
    const a = next.get(picked)!;
    const b = next.get(s);
    next.delete(picked);
    if (b !== undefined) next.set(picked, b);
    next.set(s, a);
    play("move");
    setLayout(next);
    setPicked(null);
  }
  function start() {
    play("seal");
    setGame(newPractice(layout));
    setPhase("play");
    setSelected(null);
  }

  // ── play ──
  const finishBattle = useCallback(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    setGame(p.state);
    const mineAttacked = p.battle.attacker < ARMY;
    const v = p.battle.verdict;
    const attackerWon = v === Verdict.AttackerWins || v === Verdict.FlagCaptured;
    const good = v === Verdict.BothFall ? null : mineAttacked === attackerWon;
    setLastBattle({ text: verdictText(v, mineAttacked ? "attacker" : "defender"), tone: good === null ? "neutral" : good ? "win" : "loss" });
    play(good === null ? "fall" : good ? "win" : "loss");
    if (p.state.winner !== null) later(900, () => setPhase("over"));
  }, [later]);

  const perform = useCallback((state: PState, id: number, to: number) => {
    const from = state.pieces[id].sq;
    const result = applyMove(state, id, to);
    if (!result.battle) {
      play("move");
      setGame(result.state);
      if (result.state.winner !== null) later(700, () => setPhase("over"));
      return;
    }
    play("clash");
    pending.current = { state: result.state, battle: result.battle };
    const base: BattleMoment = { handle: fakeHandle(), attacker: id, defender: result.battle.defender, from, to, stage: "computing" };
    setBattle(base);
    later(450, () => setBattle((b) => b && b.handle === base.handle ? { ...b, stage: "decrypting" } : b));
    later(900, () => setBattle((b) => b && b.handle === base.handle ? { ...b, stage: "settling" } : b));
    later(1250, () => {
      setBattle((b) => b && b.handle === base.handle ? { ...b, stage: "settled", verdict: result.battle!.verdict, settledAt: Date.now() } : b);
      finishBattle();
    });
    later(2500, () => setBattle((b) => (b?.handle === base.handle ? null : b)));
  }, [finishBattle, later]);

  // The computer replies after a short think.
  useEffect(() => {
    if (phase !== "play" || !game || game.turn !== 1 || game.winner !== null || battle) return;
    const t = setTimeout(() => {
      const m = botMove(game);
      if (m) perform(game, m.id, m.to);
    }, 750);
    return () => clearTimeout(t);
  }, [phase, game, battle, perform]);

  function skip() {
    if (pending.current) finishBattle();
    setBattle(null);
  }

  function onPlaySquare(s: number) {
    if (!game || game.turn !== 0 || game.winner !== null || battle) return;
    const occ = game.pieces.find((p) => p.alive && p.sq === s);
    if (selected !== null && targetsOf(game, selected).includes(s)) {
      if (occ && game.pieces[selected].rank === 0 && !confirm("Attack with your Flag? The Flag loses any battle it starts (unless it meets the enemy Flag), and losing it loses the game.")) return;
      setSelected(null);
      return perform(game, selected, s);
    }
    if (occ && occ.side === 0) {
      play("tap");
      return setSelected(occ.id === selected ? null : occ.id);
    }
    setSelected(null);
  }

  function resign() {
    if (!game || !confirm("Resign this practice game?")) return;
    setGame({ ...game, winner: 1, reason: "resign" });
    setPhase("over");
  }

  // ── view ──
  const over = phase === "over";
  const tiles: Record<number, Tile> = {};
  let intel: Record<number, number[]> = {};
  if (phase === "setup") layout.forEach((rank, s) => (tiles[s] = { kind: "mine", piece: s, rank }));
  else if (game) {
    const myRanks: Record<number, number> = {};
    game.pieces.forEach((p) => p.side === 0 && (myRanks[p.id] = p.rank));
    intel = deduce(game.history.filter((m) => m.battle).map((m) => m.battle!), myRanks, (p) => p < ARMY);
    for (const p of game.pieces) {
      if (!p.alive) continue;
      tiles[p.sq] = p.side === 0 ? { kind: "mine", piece: p.id, rank: p.rank } : { kind: "enemy", piece: p.id, revealed: over ? p.rank : undefined, intel: describe(intel[p.id]) };
    }
  }
  const targets = new Set<number>(game && selected !== null && game.turn === 0 && !battle ? targetsOf(game, selected) : []);
  const last = game?.history[game.history.length - 1];
  const moves = (game?.history ?? []).map((m) => ({ side: m.side, from: m.from, to: m.to, verdict: m.battle?.verdict }));
  const alive: Record<number, number> = {};
  game?.pieces.forEach((p) => p.side === 0 && p.alive && (alive[p.rank] = (alive[p.rank] ?? 0) + 1));
  const fallen = [
    { label: "Your losses", ranks: (game?.pieces ?? []).filter((p) => p.side === 0 && !p.alive).map((p) => p.rank) },
    { label: "Enemy losses", ranks: (game?.pieces ?? []).filter((p) => p.side === 1 && !p.alive).map((p) => (over ? p.rank : undefined)) },
  ];
  const myTurn = !!game && game.turn === 0 && game.winner === null && !battle;
  const sel = game && selected !== null ? game.pieces[selected] : null;
  const won = game?.winner === 0;

  return (
    <main className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Link href="/play" className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-muted hover:border-white/30 hover:text-text">← Lobby</Link>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-brass">Practice · no wallet</p>
            <h1 className="font-serif text-2xl leading-tight text-[#f4ecdb]">
              {phase === "setup" ? "Arrange your army" : over ? (won ? "Victory" : "Defeat") : battle ? "Battle" : myTurn ? "Your move" : "The computer is thinking…"}
            </h1>
          </div>
        </div>
        <button onClick={() => (phase === "setup" ? setupTour.start() : playTour.start())} className="rounded-full border border-white/10 px-4 py-1.5 text-xs font-semibold text-muted hover:border-brass hover:text-text">
          ? Show me around
        </button>
      </div>

      {phase !== "setup" && game && <FlagAlert show={!over && flagInDanger(game, 0)} />}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 self-start">
          <div className="mx-auto w-full" style={{ maxWidth: "calc((100svh - 17.5rem) * 9 / 7)" }}>
            <PlayerBar name="Computer" sub={phase === "setup" ? "Sealed army · ready" : `Sealed army · ${21 - fallen[1].ranks.length} left`} active={!!game && !over && game.turn === 1} enemy />
            <div className="relative my-2" data-tour="board">
              <GameBoard
                tiles={tiles}
                perspective={0}
                selected={phase === "setup" ? picked : sel?.alive ? sel.sq : null}
                targets={targets}
                homeRows={phase === "setup" ? home : undefined}
                lastMove={last ? [last.from, last.to] : null}
                onSquare={phase === "setup" ? onSetupSquare : onPlaySquare}
                disabled={over}
                battle={battle}
              />
              <BattleCinematic practice moment={battle} result={lastBattle?.text ?? null} tone={lastBattle?.tone ?? "neutral"} onSkip={skip} />
              <AnimatePresence>
                {over && game && (
                  <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="absolute inset-x-4 top-4 z-30 rounded-2xl border border-brass/40 bg-[#0b0a09]/95 p-6 text-center shadow-2xl backdrop-blur sm:inset-x-16">
                    <p className={`text-[11px] font-semibold uppercase tracking-[.25em] ${won ? "text-win" : "text-loss"}`}>{won ? "You win" : "The computer wins"}</p>
                    <h2 className="mt-2 font-serif text-5xl text-[#f4ecdb]">{won ? "Victory." : "Defeat."}</h2>
                    <p className="mt-2 text-sm text-muted">{REASON[game.reason ?? ""] ?? ""} {game.history.length} moves. The enemy army is now unmasked on the board.</p>
                    <div className="mt-5 flex flex-wrap justify-center gap-2">
                      <button onClick={() => { setPhase("setup"); setGame(null); setLastBattle(null); }} className="rounded-full border border-white/15 px-5 py-2.5 text-sm font-semibold hover:bg-white/5">Play again</button>
                      <Link href="/play" className="rounded-full bg-brass px-5 py-2.5 text-sm font-semibold text-ink hover:bg-[#ffe055]">Play for real on Sepolia →</Link>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <PlayerBar name="You" sub={phase === "setup" ? "Gold · moves first" : `Gold · ${21 - fallen[0].ranks.length} left`} active={!!game && !over && game.turn === 0} />
          </div>
        </div>

        <aside className="space-y-4">
          {phase === "setup" ? (
            <section className="rounded-xl border border-line bg-surface p-5">
              <h2 className="font-serif text-xl text-[#f4ecdb]">Deploy your army</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">Hide your Flag where it is hard to reach. Keep a Spy near your strong pieces, and put Privates in front: they are cheap and they beat Spies.</p>
              <div className="mt-4 grid gap-2" data-tour="setup-tools">
                <button onClick={() => { const r = randomSetup(0); setLayout(new Map(r.squares.map((s, i) => [s, r.ranks[i]]))); play("tap"); }} className="rounded-md border border-line px-4 py-2.5 text-sm font-semibold hover:border-brass/60 hover:bg-raised">Shuffle layout</button>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => { saveFormation(0, layout); setNote("Formation saved in this browser."); }} className="rounded-md border border-line px-3 py-2 text-xs font-semibold hover:bg-raised">Save formation</button>
                  <button onClick={() => { const f = loadFormation(0); if (f) setLayout(f); setNote(f ? "Saved formation deployed." : "No saved formation yet."); }} className="rounded-md border border-line px-3 py-2 text-xs font-semibold hover:bg-raised">Use saved</button>
                </div>
                {note && <p className="text-xs text-muted">{note}</p>}
              </div>
              <button data-tour="start" onClick={start} className="mt-4 w-full rounded-md bg-brass px-4 py-3 font-bold text-ink shadow-lg shadow-brass/20 hover:bg-[#ffe055]">Start the battle</button>
              {picked !== null && layout.has(picked) && <p className="mt-3 text-xs text-brass">{rankName(layout.get(picked)!)} selected: tap a square to move or swap.</p>}
            </section>
          ) : (
            <section className="rounded-xl border border-line bg-surface p-5" data-tour="turn">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl text-[#f4ecdb]">{over ? "Game over" : myTurn ? "Your move" : battle ? "Battle" : "Computer's move"}</h2>
                <span className={`h-2.5 w-2.5 rounded-full ${myTurn ? "animate-pulse bg-brass" : "bg-steel"}`} />
              </div>
              <p className="mt-2 text-sm text-muted">
                {over ? "Set up a new army, or take it to Sepolia." : myTurn ? (sel ? `${rankName(sel.rank)} selected. Tap a glowing square.` : "Tap one of your pieces, then a glowing square. Step onto a sealed piece to attack.") : battle ? "Two ranks clash. Watch the referee." : "The computer is choosing a move…"}
              </p>
              {lastBattle && !battle && !over && <p className={`mt-3 rounded-md px-3 py-2 text-xs font-bold ${lastBattle.tone === "win" ? "bg-win/15 text-win" : lastBattle.tone === "loss" ? "bg-loss/15 text-loss" : "bg-raised text-muted"}`}>Last battle: {lastBattle.text}</p>}
              <p className="mt-3 text-xs leading-relaxed text-muted">Blue tags on enemy pieces are <b className="text-[#cfe0ff]">field intel</b>: what the battle results prove, e.g. “MAJ+ / SPY”.</p>
              {!over && <button onClick={resign} className="mt-3 text-xs text-muted underline-offset-4 hover:text-loss hover:underline">Resign</button>}
            </section>
          )}
          {phase !== "setup" && <MoveList moves={moves} me={0} names={["You", "Computer"]} />}
          {phase !== "setup" && <FallenPieces groups={fallen} />}
          <RankGuide alive={phase === "setup" ? Object.fromEntries([...layout.values()].reduce((m, r) => m.set(r, (m.get(r) ?? 0) + 1), new Map<number, number>())) : alive} />
          <section className="rounded-xl border border-brass/40 bg-brass/[.05] p-5" data-tour="real">
            <h2 className="font-serif text-xl text-[#f4ecdb]">Ready for the real thing?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">On Sepolia every rank is encrypted with Zama FHE. The blockchain judges each battle and nobody can peek, not even us.</p>
            <Link href="/play" className="mt-3 inline-block rounded-md bg-brass px-4 py-2 text-sm font-bold text-ink hover:bg-[#ffe055]">Play on Sepolia →</Link>
          </section>
        </aside>
      </div>
      <Tour id="practice-setup" steps={SETUP_TOUR} open={phase === "setup" && setupTour.open} onClose={setupTour.close} />
      <Tour id="practice-play" steps={PLAY_TOUR} open={phase === "play" && playTour.open} onClose={playTour.close} />
    </main>
  );
}

/** A chess-app style player strip above and below the board. */
function PlayerBar({ name, sub, active, enemy }: { name: string; sub: string; active: boolean; enemy?: boolean }) {
  return (
    <div className={`flex items-center justify-between rounded-xl border px-4 py-2.5 transition ${active ? (enemy ? "border-steel/50 bg-steel/[.08]" : "border-brass/50 bg-brass/[.08]") : "border-white/5 bg-white/[.02]"}`}>
      <div className="flex items-center gap-3">
        <span className={`grid h-8 w-8 place-items-center rounded-lg font-serif text-sm ${enemy ? "bg-[#1a1d24] text-steel" : "bg-[#efe6d2] text-[#3b2f14]"}`}>{name[0]}</span>
        <div>
          <p className="text-sm font-semibold text-[#f4ecdb]">{name}</p>
          <p className="text-[11px] text-muted">{sub}</p>
        </div>
      </div>
      {active && <span className={`flex items-center gap-2 text-xs font-semibold ${enemy ? "text-steel" : "text-brass"}`}><span className={`h-2 w-2 animate-pulse rounded-full ${enemy ? "bg-steel" : "bg-brass"}`} />{enemy ? "Thinking" : "Your turn"}</span>}
    </div>
  );
}
