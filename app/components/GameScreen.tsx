"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAccount } from "wagmi";
import clsx from "clsx";
import { type Tile } from "./Board";
import { GameBoard } from "./GameBoard";
import { BattleCinematic, type BattleMoment } from "./BattleCinematic";
import { SetupPanel, Panel } from "./SetupPanel";
import { VerifyPanel } from "./VerifyPanel";
import { SponsorPanel } from "./SponsorPanel";
import { RefereeFeed } from "./RefereeFeed";
import { FlatPiece } from "./FlatPiece";
import { play } from "@/lib/sound";
import { Phase, REASONS, isZero, useGame, useMySide, useSpiesWrite, type PieceView } from "@/hooks/useSpies";
import { useReferee } from "@/hooks/useReferee";
import { useBattles } from "@/hooks/useBattles";
import { deduce, describe } from "@/lib/intel";
import { ARMY, COLS, ROWS, RANKS, neighbours, rankName, rowOf, verdictText, Verdict, type VerdictCode, errMsg } from "@/lib/game";
import { loadArmy } from "@/lib/army";
import { loadNotes, saveNotes } from "@/lib/notes";
import { BOT_ADDRESS } from "@/lib/contracts";

const short = (a: string) => (a.toLowerCase() === BOT_ADDRESS.toLowerCase() ? "Computer" : `${a.slice(0, 6)}…${a.slice(-4)}`);

export function GameScreen({ id: raw }: { id: string }) {
  const id = useMemo(() => BigInt(raw.replace(/\D/g, "") || "0"), [raw]);
  const { address } = useAccount();
  const { data, isLoading, error } = useGame(id);
  const game = data?.game;
  const side = useMySide(game);
  const ref = useReferee(id, data, side);
  const { send } = useSpiesWrite();
  const [selected, setSelected] = useState<number | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [actErr, setActErr] = useState<string | null>(null);
  const [mine, setMine] = useState<Record<number, number>>({});
  const [notes, setNotes] = useState<Record<number, number>>({});
  const [noteFor, setNoteFor] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<Record<number, number>>({});
  const [now, setNow] = useState(() => Date.now());
  const [dismissedBattle, setDismissedBattle] = useState<string | null>(null);
  const [cameraResetKey, setCameraResetKey] = useState(0);
  const battleLog = useBattles(id, data?.game.moves);
  // Last move, found by diffing piece squares between polls (chess-style highlight).
  const prevSquares = useRef<Record<number, number> | null>(null);
  const [lastMove, setLastMove] = useState<number[] | null>(null);
  useEffect(() => {
    if (!data) return;
    const cur: Record<number, number> = {};
    for (const p of data.pieces) if (p.alive) cur[p.index] = p.square;
    const prev = prevSquares.current;
    if (prev) for (const k of Object.keys(cur)) {
      const i = Number(k);
      if (prev[i] !== undefined && prev[i] !== cur[i]) setLastMove([prev[i], cur[i]]);
    }
    prevSquares.current = cur;
  }, [data]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const battleAt = ref.lastBattle?.at;
  useEffect(() => {
    const b = ref.lastBattle;
    if (!b || !data) return;
    const mineAtk = side !== null && Math.floor(b.attacker / ARMY) === side;
    const mineDef = side !== null && Math.floor(b.defender / ARMY) === side;
    const atkWon = b.verdict === Verdict.AttackerWins || b.verdict === Verdict.FlagCaptured;
    const defWon = b.verdict === Verdict.DefenderWins || b.verdict === Verdict.AttackerFlagLost;
    play("clash");
    setTimeout(() => play((mineAtk && atkWon) || (mineDef && defWon) ? "win" : mineAtk || mineDef ? (b.verdict === Verdict.BothFall ? "fall" : "loss") : "fall"), 350);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleAt]);
  const sealedKey = `${data?.game.sealed_[0]}-${data?.game.sealed_[1]}`;
  useEffect(() => {
    if (!address) return;
    setMine(loadArmy(raw, address));
    setNotes(loadNotes(raw, address));
  }, [raw, address, sealedKey]);

  if (isLoading) return <Shell><p className="text-muted">Loading game #{raw}…</p></Shell>;
  if (error || !data || !game || game.phase === Phase.None)
    return (
      <Shell>
        <p className="text-muted">Game #{raw} doesn&apos;t exist yet.</p>
        <Link href="/play" className="mt-4 inline-block text-brass">← Back to the lobby</Link>
      </Shell>
    );

  const { pieces, board } = data;
  const perspective: 0 | 1 = side ?? 0;
  const myTurn = side !== null && game.phase === Phase.Playing && game.turn === side && !game.battlePending && !game.claimPending;
  const isMine = (p: number) => side !== null && Math.floor(p / ARMY) === side;

  // Field intel: what the signed verdicts prove about each surviving enemy piece.
  const intel = side === null ? {} : deduce(battleLog.data ?? [], mine, isMine);

  // Tiles
  const tiles: Record<number, Tile> = {};
  for (const p of pieces) {
    if (!p.alive) continue;
    if (board[p.square] !== p.index + 1) continue;
    const pSide = Math.floor(p.index / ARMY);
    const r = revealed[p.index];
    if (side === null ? pSide === 0 : pSide === side) tiles[p.square] = { kind: "mine", piece: p.index, rank: r ?? mine[p.index] };
    else tiles[p.square] = { kind: "enemy", piece: p.index, note: notes[p.index], revealed: r, intel: describe(intel[p.index]) };
  }

  const sel = selected !== null ? pieces[selected] : null;
  const targets = new Set<number>();
  if (myTurn && sel && sel.alive) {
    for (const t of neighbours(sel.square)) {
      const occ = board[t];
      if (occ === 0 || !isMine(occ - 1)) targets.add(t);
    }
  }
  const flash = new Set<number>();
  if (game.battlePending) {
    flash.add(pieces[game.attacker]?.square);
    flash.add(pieces[game.defender]?.square);
  }

  async function act(label: string, fn: string, args: unknown[], gas?: bigint) {
    setPending(label);
    setActErr(null);
    try {
      await send(fn, args, { game, gas: gas ?? (game!.vsBot ? 3_000_000n : undefined) });
    } catch (e) {
      setActErr(errMsg(e));
    } finally {
      setPending(null);
    }
  }

  function onSquare(s: number) {
    if (game!.phase !== Phase.Playing) return;
    const occ = board[s];
    if (selected !== null && targets.has(s)) {
      const piece = selected;
      setSelected(null);
      play(occ ? "clash" : "move");
      return act(occ ? "Attacking…" : "Moving…", "move", [id, piece, s]);
    }
    if (occ && isMine(occ - 1)) {
      play("tap");
      return setSelected(occ - 1 === selected ? null : occ - 1);
    }
    if (occ && side !== null) return setNoteFor(occ - 1);
    setSelected(null);
  }

  // The handle ties the cinematic to one on-chain battle. The clock dismisses a
  // completed result; every visible referee stage comes from a real feed entry.
  const liveEntry = game.battlePending ? ref.feed.find((e) => e.kind === "battle" && e.handle === game.verdict) : undefined;
  const recentEntry = !game.battlePending ? ref.feed.find((e) => e.kind === "battle" && e.stage === "settled" && e.settledAt && now - e.settledAt < 3500) : undefined;
  const battleMoment: BattleMoment | null = game.battlePending ? {
    handle: game.verdict,
    attacker: game.attacker,
    defender: game.defender,
    from: liveEntry?.from ?? pieces[game.attacker].square,
    to: liveEntry?.to ?? pieces[game.defender].square,
    stage: liveEntry?.stage ?? "computing",
    verdict: liveEntry?.verdict,
    settledAt: liveEntry?.settledAt,
  } : recentEntry?.from !== undefined && recentEntry.to !== undefined && recentEntry.attacker !== undefined && recentEntry.defender !== undefined ? {
    handle: recentEntry.handle,
    attacker: recentEntry.attacker,
    defender: recentEntry.defender,
    from: recentEntry.from,
    to: recentEntry.to,
    stage: "settled",
    verdict: recentEntry.verdict,
    settledAt: recentEntry.settledAt,
  } : null;
  const visibleBattle = battleMoment?.handle === dismissedBattle ? null : battleMoment;
  const shownVerdict = visibleBattle?.stage === "settled" ? visibleBattle.verdict as VerdictCode | undefined : undefined;
  let stampText: string | null = null;
  let tone: "win" | "loss" | "neutral" = "neutral";
  if (visibleBattle && shownVerdict !== undefined) {
    const role = side === null ? "spectator" : isMine(visibleBattle.attacker) ? "attacker" : isMine(visibleBattle.defender) ? "defender" : "spectator";
    stampText = verdictText(shownVerdict, role);
    const iWon =
      (role === "attacker" && (shownVerdict === Verdict.AttackerWins || shownVerdict === Verdict.FlagCaptured)) ||
      (role === "defender" && (shownVerdict === Verdict.DefenderWins || shownVerdict === Verdict.AttackerFlagLost));
    const iLost =
      (role === "attacker" && (shownVerdict === Verdict.DefenderWins || shownVerdict === Verdict.AttackerFlagLost)) ||
      (role === "defender" && (shownVerdict === Verdict.AttackerWins || shownVerdict === Verdict.FlagCaptured));
    tone = iWon ? "win" : iLost ? "loss" : "neutral";
  }

  const selRank = sel ? mine[sel.index] : undefined;
  const farRow = side === 0 ? ROWS - 1 : 0;
  const canFlagRun =
    myTurn && sel && selRank === 0 && rowOf(sel.square) === farRow &&
    !neighbours(sel.square).some((t) => board[t] && !isMine(board[t] - 1));
  const idle = game.lastActionAt ? Math.max(0, Math.floor(now / 1000) - game.lastActionAt) : 0;
  const canTimeout =
    side !== null && !game.vsBot && game.phase === Phase.Playing && game.turn !== side && !game.battlePending && idle > 600;

  const opponent = side === null ? null : game.vsBot ? "Computer" : isZero(game.players[1 - side]) ? "waiting…" : short(game.players[1 - side]);
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  return (
    <Shell>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted">Game #{raw}{game.vsBot ? " · vs Computer" : ""}</p>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            {game.phase === Phase.Lobby && "Waiting for an opponent"}
            {game.phase === Phase.Setup && "Deploy your army"}
            {game.phase === Phase.Playing && (game.battlePending ? "Battle in progress" : side === null ? `Side ${game.turn === 0 ? "Gold" : "Steel"} to move` : myTurn ? "Your move" : "Opponent's move")}
            {game.phase === Phase.Finished && (side === null ? "Match complete" : game.winner === side ? "Victory" : "Defeat")}
          </h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <Chip color="bg-brass">{side === null ? short(game.players[0]) : "You"}</Chip>
          <span className="text-muted">vs</span>
          <Chip color="bg-steel">{side === null ? (game.vsBot ? "Computer" : short(game.players[1])) : opponent}</Chip>
        </div>
      </div>

      {game.phase === Phase.Finished && (
        <section className={`mb-6 overflow-hidden rounded-xl border ${side !== null && game.winner !== side ? "border-loss/40 bg-[radial-gradient(circle_at_90%_10%,rgba(255,90,95,.13),transparent_50%),#1c1e23]" : "border-win/40 bg-[radial-gradient(circle_at_90%_10%,rgba(61,220,151,.13),transparent_50%),#1c1e23]"}`}>
          <div className="flex flex-col gap-5 p-6 lg:flex-row lg:items-end lg:justify-between sm:p-8">
            <div>
              <p className={`text-[11px] font-bold uppercase tracking-[.2em] ${side !== null && game.winner !== side ? "text-loss" : "text-win"}`}>Final result · Game #{raw}</p>
              <h2 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{side === null ? `${game.winner === 0 ? "Gold" : "Steel"} wins.` : game.winner === side ? game.reason === 1 ? "Flag captured. Victory." : "Victory is yours." : "Your opponent wins."}</h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{REASONS[game.reason] ?? "Match complete"}. The result is recorded on Sepolia. Open the audit to reveal ranks and check each signed battle verdict.</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <a href="#verification" className="rounded-md border border-[#766951] px-4 py-2.5 text-sm font-semibold hover:border-brass hover:bg-brass/5">Replay & verify ↓</a>
              <a href={`https://x.com/intent/post?text=${encodeURIComponent("I played Spies: a hidden-rank war game whose battles are judged on encrypted pieces. Check the Sepolia match and replay its proof.")}&url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noreferrer" className="rounded-md border border-line px-4 py-2.5 text-sm font-semibold hover:bg-raised">Share match ↗</a>
              <Link href="/play" className="rounded-md bg-brass px-4 py-2.5 text-sm font-bold text-ink hover:bg-[#ffe055]">Play again ↗</Link>
            </div>
          </div>
        </section>
      )}

      {game.phase === Phase.Lobby && (
        <Panel title="Invite a friend">
          <p className="text-sm text-muted">Send this link. When they join, you both arrange your armies in secret.</p>
          <div className="mt-3 flex gap-2">
            <input readOnly value={shareUrl} className="flex-1 rounded-md border border-line bg-ink px-3 py-2 text-sm" />
            <button onClick={() => navigator.clipboard.writeText(shareUrl)} className="rounded-md bg-brass px-4 py-2 text-sm font-semibold text-ink">Copy</button>
          </div>
          {side === null && address && (
            <button onClick={() => act("Joining…", "join", [id])} className="mt-4 rounded-md bg-brass px-4 py-2 font-semibold text-ink">
              Join this game
            </button>
          )}
        </Panel>
      )}

      {game.phase === Phase.Setup && side !== null && (
        <div className="space-y-6">
          <SetupPanel id={id} game={game} side={side} />
          {ref.feed.length > 0 && <RefereeFeed feed={ref.feed} />}
        </div>
      )}
      {game.phase === Phase.Setup && side === null && <Panel title="Armies are being deployed">Both players are arranging their secret armies.</Panel>}

      {(game.phase === Phase.Playing || game.phase === Phase.Finished) && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="relative min-w-0">
            <GameBoard
              tiles={tiles}
              perspective={perspective}
              selected={sel ? sel.square : null}
              targets={targets}
              flash={flash}
              lastMove={lastMove}
              onSquare={onSquare}
              disabled={!!pending || game.battlePending || game.phase === Phase.Finished}
              battle={visibleBattle}
              cameraResetKey={cameraResetKey}
            />
            <BattleCinematic moment={visibleBattle} result={stampText} tone={tone} onSkip={() => {
              if (visibleBattle) setDismissedBattle(visibleBattle.handle);
              setCameraResetKey((key) => key + 1);
            }} />
            {noteFor !== null && (
              <NotePicker
                current={notes[noteFor]}
                onPick={(r) => {
                  const next = { ...notes };
                  if (r === null) delete next[noteFor];
                  else next[noteFor] = r;
                  setNotes(next);
                  if (address) saveNotes(raw, address, next);
                  setNoteFor(null);
                }}
              />
            )}
          </div>
          <aside className="space-y-4">
            {game.phase === Phase.Playing && (
              <Panel title={myTurn ? "Your move" : "Status"}>
                <p className="text-sm text-muted">
                  {pending ??
                    ref.status ??
                    (myTurn
                      ? sel
                        ? `${selRank !== undefined ? rankName(selRank) : "Piece"} selected. Tap a highlighted square.`
                        : "Tap one of your pieces, then a square next to it. Step onto an enemy to attack."
                      : side === null
                        ? "Spectating. Ranks are hidden from you too."
                        : game.vsBot
                          ? "The computer is thinking…"
                          : "Waiting for your opponent.")}
                </p>
                {canFlagRun && (
                  <button onClick={() => act("Claiming flag run…", "claimFlagRun", [id, sel!.index])} className="mt-3 w-full rounded-md bg-win px-4 py-2 font-semibold text-ink">
                    🏁 Claim flag run
                  </button>
                )}
                {canTimeout && (
                  <button onClick={() => act("Claiming timeout…", "claimTimeout", [id])} className="mt-3 w-full rounded-md border border-line px-4 py-2 text-sm">
                    Opponent idle {Math.floor(idle / 60)} min: claim the win
                  </button>
                )}
                {side !== null && (
                  <button
                    onClick={() => confirm("Resign this game?") && act("Resigning…", "resign", [id])}
                    className="mt-3 text-xs text-muted underline-offset-4 hover:text-loss hover:underline"
                  >
                    Resign
                  </button>
                )}
                {(actErr || ref.error) && <p className="mt-3 break-words text-xs text-loss">{actErr || ref.error}</p>}
                <p className="mt-4 text-xs text-muted">Move {game.moves} · Tap an enemy piece to tag your guess (private to you). Blue tags are field intel: what the signed battle verdicts prove about that piece.</p>
              </Panel>
            )}
            <CapturedPieces pieces={pieces} side={side} mine={mine} revealed={revealed} />
            {side !== null && <RankGuide pieces={pieces} side={side} mine={mine} />}
            <RefereeFeed feed={ref.feed} history={battleLog.data} />
            {game.phase === Phase.Finished && <div id="verification" className="scroll-mt-24"><VerifyPanel id={id} game={game} pieces={pieces} onRevealed={setRevealed} /></div>}
            <SponsorPanel id={id} game={game} side={side} />
            <p className="text-center text-xs text-muted">
              Every move is a Sepolia transaction. Ranks stay hidden during play; a finished game can be audited.
            </p>
          </aside>
        </div>
      )}
    </Shell>
  );
}

function CapturedPieces({ pieces, side, mine, revealed }: { pieces: PieceView[]; side: 0 | 1 | null; mine: Record<number, number>; revealed: Record<number, number> }) {
  const groups = [0, 1].map((army) => ({
    label: side === null ? `${army === 0 ? "Gold" : "Steel"} lost` : army === side ? "Your losses" : "Enemy losses",
    fallen: pieces.filter((piece) => !piece.alive && Math.floor(piece.index / ARMY) === army),
    known: side !== null && army === side,
  }));
  return <Panel title="Fallen pieces">
    <div className="space-y-4">
      {groups.map((group) => <div key={group.label}>
        <div className="mb-2 flex items-center justify-between text-xs"><span className="font-semibold text-muted">{group.label}</span><span className="font-mono text-muted">{group.fallen.length} / 21</span></div>
        {group.fallen.length ? <div className="flex flex-wrap gap-1.5">
          {group.fallen.map((piece) => {
            const rank = revealed[piece.index] ?? (group.known ? mine[piece.index] : undefined);
            return <span key={piece.index} aria-label={rank === undefined ? "Sealed fallen piece" : rankName(rank)} title={rank === undefined ? "Rank sealed until audit" : rankName(rank)} className={`grid h-10 w-9 place-items-center rounded border ${rank === undefined ? "border-steel/30 bg-steel/[.06]" : "border-brass/30 bg-brass/[.06]"}`}><FlatPiece rank={rank} sealed={rank === undefined} /></span>;
          })}
        </div> : <p className="text-xs text-muted/70">None yet</p>}
      </div>)}
    </div>
  </Panel>;
}

/** Who beats whom, with how many of each rank you still have on the board. */
function RankGuide({ pieces, side, mine }: { pieces: PieceView[]; side: 0 | 1; mine: Record<number, number> }) {
  const alive: Record<number, number> = {};
  for (const p of pieces) if (p.alive && Math.floor(p.index / ARMY) === side && mine[p.index] !== undefined) alive[mine[p.index]] = (alive[mine[p.index]] ?? 0) + 1;
  return <details className="group rounded-xl border border-line bg-surface">
    <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-display text-lg font-bold">Rank guide<span className="text-xs font-normal text-muted group-open:hidden">Show</span></summary>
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

function NotePicker({ current, onPick }: { current?: number; onPick: (r: number | null) => void }) {
  const opts = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-ink/70 backdrop-blur-sm" onClick={() => onPick(current ?? null)}>
      <div className="w-72 rounded-xl border border-line bg-surface p-4" onClick={(e) => e.stopPropagation()}>
        <p className="font-semibold">What do you think it is?</p>
        <p className="text-xs text-muted">Only you see this tag.</p>
        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {opts.map((r) => (
            <button key={r} onClick={() => onPick(r)} className={clsx("rounded border px-2 py-1.5 text-xs", current === r ? "border-steel bg-steel/20" : "border-line hover:bg-raised")}>
              {rankName(r)}
            </button>
          ))}
        </div>
        <button onClick={() => onPick(null)} className="mt-3 w-full text-xs text-muted hover:text-text">Clear tag</button>
      </div>
    </div>
  );
}

function Chip({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {children}
    </span>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>;
}

export const _cols = COLS;
