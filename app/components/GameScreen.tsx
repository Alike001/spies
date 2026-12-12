"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAccount } from "wagmi";
import clsx from "clsx";
import { type Tile } from "./Board";
import { PlayerBar } from "./PlayerBar";
import { GameBoard } from "./GameBoard";
import { BattleCinematic, type BattleMoment } from "./BattleCinematic";
import { SetupPanel, Panel } from "./SetupPanel";
import { VerifyPanel } from "./VerifyPanel";
import { SponsorPanel } from "./SponsorPanel";
import { RefereeFeed } from "./RefereeFeed";
import { play } from "@/lib/sound";
import { Phase, REASONS, isZero, useGame, useMySide, useSpiesWrite } from "@/hooks/useSpies";
import { useReferee } from "@/hooks/useReferee";
import { useBattles } from "@/hooks/useBattles";
import { useMoves } from "@/hooks/useMoves";
import { FallenPieces, FlagAlert, MoveList, RankGuide } from "./GamePanels";
import { Tour, useTour, type TourStep } from "./Tour";
import { useRouter } from "next/navigation";
import { closeRoom } from "@/lib/rooms";
import { deduce, describe } from "@/lib/intel";
import { ARMY, COLS, ROWS, neighbours, rankName, rowOf, verdictText, Verdict, type VerdictCode, errMsg } from "@/lib/game";
import { loadArmy, saveArmy } from "@/lib/army";
import { useDecryptPublicValues, useDecryptValues } from "@zama-fhe/react-sdk";
import type { Hex } from "viem";
import { buildReplay } from "@/lib/replay";
import { ReplayBar } from "./ReplayBar";
import type { PieceView } from "@/hooks/useSpies";
import { loadNotes, saveNotes } from "@/lib/notes";
import { BOT_ADDRESS, SPIES_ADDRESS, explorerTx } from "@/lib/contracts";

const GAME_TOUR: TourStep[] = [
  { target: "board", title: "The live battlefield", body: "This board is read from the Sepolia contract every few seconds. Your figurines show the ranks only you can decrypt. The cloaked pieces are your opponent's encrypted army." },
  { target: "turn", title: "Your turn and status", body: "When it says Your move, tap a piece and then a glowing square. Each move is a real transaction, signed by your one-tap key so no wallet pop-up interrupts you." },
  { target: "moves", title: "The score sheet", body: "Every move, chess-style, straight from chain logs. Click one to open its transaction." },
  { target: "referee", title: "The referee, live", body: "When pieces clash, watch the encrypted verdict, its KMS-signed decryption and the on-chain signature check, step by step." },
  { target: "guide", title: "Rank guide", body: "Who beats whom, and how many of each rank you still have." },
];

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
  const [sentAt, setSentAt] = useState<number | null>(null);
  // The piece is drawn on its new square as soon as you move; the chain confirms it a block later.
  const [optimistic, setOptimistic] = useState<{ piece: number; to: number } | null>(null);
  const [actErr, setActErr] = useState<string | null>(null);
  const [mine, setMine] = useState<Record<number, number>>({});
  const [notes, setNotes] = useState<Record<number, number>>({});
  const [noteFor, setNoteFor] = useState<number | null>(null);
  const [revealed, setRevealed] = useState<Record<number, number>>({});
  const [now, setNow] = useState(() => Date.now());
  const [dismissedBattle, setDismissedBattle] = useState<string | null>(null);
  const [replayAt, setReplayAt] = useState<number | null>(null);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const { mutateAsync: publicDecrypt } = useDecryptPublicValues();
  const battleLog = useBattles(id, data?.game.moves);
  const moveLog = useMoves(id, data?.game.moves, data?.game.battlePending);
  const router = useRouter();
  const tour = useTour("game", data?.game.phase === Phase.Playing && side !== null);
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

  // An audited game's ranks are public: decrypt them for everyone (no wallet), so the replay is unmasked.
  const auditable = !!data && data.game.phase === Phase.Finished && data.game.revealed;
  useEffect(() => {
    if (!auditable || !data || Object.keys(revealed).length) return;
    let live = true;
    (async () => {
      const handles = data.pieces.map((p) => p.rank).filter((h) => !/^0x0+$/.test(h)) as Hex[];
      const out: Record<number, number> = {};
      for (let i = 0; i < handles.length; i += 16) {
        const r = await publicDecrypt(handles.slice(i, i + 16));
        data.pieces.forEach((p) => {
          const v = r.clearValues[p.rank as Hex];
          if (v !== undefined) out[p.index] = Number(v);
        });
      }
      if (live) setRevealed(out);
    })().catch((e) => console.warn("audit decrypt failed", e));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auditable]);
  const frames = useMemo(
    () => (data && moveLog.data && data.game.phase === Phase.Finished ? buildReplay(data.pieces.map((p) => p.square), moveLog.data) : null),
    [data, moveLog.data],
  );

  // /game/7?replay opens straight into the replay (linked from the landing page).
  const hasFrames = !!frames && frames.length > 1;
  useEffect(() => {
    if (!hasFrames || !new URLSearchParams(window.location.search).has("replay")) return;
    setReplayAt(0);
    setReplayPlaying(true);
    setTimeout(() => document.getElementById("battlefield")?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  }, [hasFrames]);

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
    const at = optimistic?.piece === p.index ? optimistic.to : p.square;
    if (side === null ? pSide === 0 : pSide === side) tiles[at] = { kind: "mine", piece: p.index, rank: r ?? mine[p.index] };
    else tiles[at] = { kind: "enemy", piece: p.index, note: notes[p.index], revealed: r, intel: describe(intel[p.index]) };
  }

  const replayFrame = replayAt !== null && frames ? frames[Math.min(replayAt, frames.length - 1)] : null;
  if (replayFrame) {
    for (const k of Object.keys(tiles)) delete tiles[Number(k)];
    for (const [k, sq] of Object.entries(replayFrame.squares)) {
      const i = Number(k);
      const pSide = Math.floor(i / ARMY);
      const r = revealed[i] ?? (isMine(i) ? mine[i] : undefined);
      if (side === null ? pSide === 0 : pSide === side) tiles[sq] = { kind: "mine", piece: i, rank: r };
      else tiles[sq] = { kind: "enemy", piece: i, revealed: r };
    }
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
    setSentAt(Date.now());
    setActErr(null);
    try {
      await send(fn, args, { game, gas: gas ?? (game!.vsBot ? 3_000_000n : undefined) });
    } catch (e) {
      setActErr(errMsg(e));
    } finally {
      setPending(null);
      setSentAt(null);
      setOptimistic(null);
    }
  }

  function onSquare(s: number) {
    if (game!.phase !== Phase.Playing) return;
    const occ = board[s];
    if (selected !== null && targets.has(s)) {
      const piece = selected;
      if (occ && mine[piece] === 0 && !confirm("Attack with your Flag? The Flag loses any battle it starts (unless it meets the enemy Flag), and losing it loses the game.")) return;
      setSelected(null);
      play(occ ? "clash" : "move");
      if (!occ) setOptimistic({ piece, to: s });
      return act(occ ? "Attacking" : "Moving", "move", [id, piece, s]);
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

  const myAlive: Record<number, number> = {};
  let flagThreat = false;
  for (const pc of pieces) {
    if (!pc.alive || !isMine(pc.index) || mine[pc.index] === undefined) continue;
    myAlive[mine[pc.index]] = (myAlive[mine[pc.index]] ?? 0) + 1;
    if (mine[pc.index] === 0 && game.phase === Phase.Playing) flagThreat = neighbours(pc.square).some((t) => board[t] && !isMine(board[t] - 1));
  }

  const opponent = side === null ? null : game.vsBot ? "Computer" : isZero(game.players[1 - side]) ? "waiting…" : short(game.players[1 - side]);
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";
  // Chess-app strips: the opponent above the board, you below. Spectators see Steel above, Gold below.
  const bottom: 0 | 1 = side ?? 0;
  const top: 0 | 1 = bottom === 0 ? 1 : 0;
  const lostOf = (army: number) => pieces.filter((pc) => !pc.alive && Math.floor(pc.index / ARMY) === army).length;
  const barFor = (army: 0 | 1) => {
    const isMe = side === army;
    const who = side === null ? (army === 1 && game.vsBot ? "Computer" : short(game.players[army])) : isMe ? "You" : opponent ?? "Opponent";
    const turnNow = game.phase === Phase.Playing && !game.battlePending && game.turn === army;
    return {
      name: who,
      sub: `${army === 0 ? "Gold" : "Steel"} · ${ARMY - lostOf(army)} left`,
      active: turnNow,
      enemy: side === null ? army === 1 : !isMe,
      activeLabel: isMe ? "Your turn" : "To move",
    };
  };

  return (
    <Shell>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Link href="/play" className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-muted hover:border-white/30 hover:text-text">← Lobby</Link>
          <div>
          <p className="text-[10px] font-semibold uppercase tracking-[.24em] text-brass">Game #{raw} · Sepolia{game.vsBot ? " · vs Computer" : ""}</p>
          <h1 className="font-serif text-2xl leading-tight text-[#f4ecdb]">
            {game.phase === Phase.Lobby && "Waiting for an opponent"}
            {game.phase === Phase.Setup && "Deploy your army"}
            {game.phase === Phase.Playing && (game.battlePending ? "Battle in progress" : side === null ? `Side ${game.turn === 0 ? "Gold" : "Steel"} to move` : myTurn ? "Your move" : "Opponent's move")}
            {game.phase === Phase.Finished && (side === null ? "Match complete" : game.winner === side ? "Victory" : "Defeat")}
          </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {game.phase === Phase.Playing && side !== null && <button onClick={tour.start} className="rounded-full border border-white/10 px-3 py-1.5 text-xs font-semibold text-muted hover:border-brass hover:text-text">? Help</button>}
          {!(game.phase === Phase.Playing || game.phase === Phase.Finished) && <>
            <Chip color="bg-brass">{side === null ? short(game.players[0]) : "You"}</Chip>
            <span className="text-muted">vs</span>
            <Chip color="bg-steel">{side === null ? (game.vsBot ? "Computer" : short(game.players[1])) : opponent}</Chip>
          </>}
        </div>
      </div>

      {game.phase === Phase.Finished && (
        <section className={`mb-6 overflow-hidden rounded-xl border ${side !== null && game.winner !== side ? "border-loss/40 bg-[radial-gradient(circle_at_90%_10%,rgba(255,90,95,.13),transparent_50%),#15130f]" : "border-win/40 bg-[radial-gradient(circle_at_90%_10%,rgba(61,220,151,.13),transparent_50%),#15130f]"}`}>
          <div className="flex flex-col gap-5 p-6 lg:flex-row lg:items-end lg:justify-between sm:p-8">
            <div>
              <p className={`text-[11px] font-bold uppercase tracking-[.2em] ${side !== null && game.winner !== side ? "text-loss" : "text-win"}`}>Final result · Game #{raw}</p>
              <h2 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{side === null ? `${game.winner === 0 ? "Gold" : "Steel"} wins.` : game.winner === side ? game.reason === 1 ? "Flag captured. Victory." : "Victory is yours." : "Your opponent wins."}</h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{REASONS[game.reason] ?? "Match complete"}. The result is recorded on Sepolia. Open the audit to reveal ranks and check each signed battle verdict.</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {frames && frames.length > 1 && (
                <button onClick={() => { setReplayAt(0); setReplayPlaying(true); setTimeout(() => document.getElementById("battlefield")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50); }} className="rounded-md bg-brass px-4 py-2.5 text-sm font-bold text-ink hover:bg-[#ffe055]">
                  ▶ Watch the {game.revealed ? "unmasked " : ""}replay
                </button>
              )}
              <a href="#verification" className="rounded-md border border-[#766951] px-4 py-2.5 text-sm font-semibold hover:border-brass hover:bg-brass/5">Verify every battle ↓</a>
              <a href={`https://x.com/intent/post?text=${encodeURIComponent("I played Spies: a hidden-rank war game whose battles are judged on encrypted pieces. Check the Sepolia match and replay its proof.")}&url=${encodeURIComponent(shareUrl)}`} target="_blank" rel="noreferrer" className="rounded-md border border-line px-4 py-2.5 text-sm font-semibold hover:bg-raised">Share match →</a>
              <Link href="/play" className="rounded-md border border-line px-4 py-2.5 text-sm font-semibold hover:bg-raised">Play again →</Link>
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
          {side === 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-4">
              <button onClick={() => { closeRoom(raw); router.push("/play"); }} className="rounded-md border border-line px-4 py-2 text-sm font-semibold hover:border-loss/60 hover:text-loss">Close this room</button>
              <button onClick={() => { closeRoom(raw); router.push("/play"); }} className="rounded-md border border-line px-4 py-2 text-sm font-semibold hover:bg-raised">Play the computer instead</button>
              <p className="w-full text-xs text-muted">Closing hides the room from the lobby. Nothing is staked, so an unused room costs nothing; if someone joins later you can simply resign.</p>
            </div>
          )}
        </Panel>
      )}

      {game.phase === Phase.Setup && side !== null && (
        <div className="space-y-6">
          <SetupPanel id={id} game={game} side={side} />
          {ref.error && <p className="rounded-lg border border-[#e9c46a]/30 bg-[#e9c46a]/5 px-4 py-3 text-xs text-[#e9c46a]">The referee hit a snag and will retry by itself: {ref.error}</p>}
          {ref.feed.length > 0 && <RefereeFeed feed={ref.feed} />}
        </div>
      )}
      {game.phase === Phase.Setup && side === null && <Panel title="Armies are being deployed">Both players are arranging their secret armies.</Panel>}

      {(game.phase === Phase.Playing || game.phase === Phase.Finished) && (
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-center">
          <div id="battlefield" className="mx-auto w-full min-w-0 scroll-mt-20 lg:mx-0" style={{ maxWidth: "calc((100svh - 19rem) * 9 / 7)" }}>
          <FlagAlert show={flagThreat} />
          {frames && replayAt !== null && (
            <ReplayBar frames={frames} at={Math.min(replayAt, frames.length - 1)} setAt={setReplayAt} playing={replayPlaying} setPlaying={setReplayPlaying} ranks={revealed} hold={game.revealed && Object.keys(revealed).length === 0} names={side === 1 ? ["Opponent", "You"] : side === 0 ? ["You", game.vsBot ? "Computer" : "Opponent"] : ["Gold", "Steel"]} />
          )}
          <PlayerBar {...barFor(top)} />
          <div className="relative my-2 min-w-0" data-tour="board">
            <GameBoard
              tiles={tiles}
              perspective={perspective}
              selected={sel ? sel.square : null}
              targets={targets}
              flash={flash}
              lastMove={replayFrame ? (replayFrame.move ? [replayFrame.move.from, replayFrame.move.to] : null) : lastMove}
              onSquare={onSquare}
              disabled={!!pending || game.battlePending || game.phase === Phase.Finished}
              battle={visibleBattle}
            />
            <BattleCinematic moment={visibleBattle} result={stampText} tone={tone} onSkip={() => {
              if (visibleBattle) setDismissedBattle(visibleBattle.handle);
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
          <PlayerBar {...barFor(bottom)} />
          {side !== null && game.sealed_[side] && Object.keys(mine).length === 0 && address && (
            <RecoverRanks pieces={pieces.filter((pc) => Math.floor(pc.index / ARMY) === side)} onDone={(ranks) => { setMine(ranks); saveArmy(raw, address, ranks); }} />
          )}
          </div>
          <aside className="w-full shrink-0 space-y-3 lg:w-[340px]">
            {game.phase === Phase.Playing && (
              <div data-tour="turn"><Panel title={myTurn ? "Your move" : "Status"}>
                <p className="text-sm text-muted">
                  {(pending && `${pending} · confirming on Sepolia${sentAt ? ` (${Math.max(0, Math.round((now - sentAt) / 1000))}s)` : ""}. Blocks land every ~12 seconds${game.vsBot ? "; the computer replies in the same block" : ""}.`) ??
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
              </Panel></div>
            )}
            <MoveList moves={moveLog.data ?? []} me={side} names={side === null ? ["Gold", "Steel"] : side === 0 ? ["You", game.vsBot ? "Computer" : "Opponent"] : ["Opponent", "You"]} explorer={explorerTx} />
            <FallenPieces groups={[0, 1].map((army) => ({
              label: side === null ? `${army === 0 ? "Gold" : "Steel"} lost` : army === side ? "Your losses" : "Enemy losses",
              ranks: pieces.filter((pc) => !pc.alive && Math.floor(pc.index / ARMY) === army).map((pc) => revealed[pc.index] ?? (side !== null && army === side ? mine[pc.index] : undefined)),
            }))} />
            {side !== null && <RankGuide alive={myAlive} />}
            <div data-tour="referee"><RefereeFeed feed={ref.feed} history={battleLog.data} /></div>
            {game.phase === Phase.Finished && <div id="verification" className="scroll-mt-24"><VerifyPanel id={id} game={game} pieces={pieces} onRevealed={setRevealed} /></div>}
            <SponsorPanel id={id} game={game} side={side} />
            <p className="text-center text-xs text-muted">
              Every move is a Sepolia transaction. Ranks stay hidden during play; a finished game can be audited.
            </p>
          </aside>
        </div>
      )}
      <Tour id="game" steps={GAME_TOUR} open={tour.open} onClose={tour.close} />
    </Shell>
  );
}

/** Your ranks live in this browser after sealing. On another browser, decrypt them from the chain (one signature). */
function RecoverRanks({ pieces, onDone }: { pieces: PieceView[]; onDone: (ranks: Record<number, number>) => void }) {
  const [on, setOn] = useState(false);
  const inputs = pieces.map((pc) => ({ encryptedValue: pc.rank, contractAddress: SPIES_ADDRESS }));
  const q = useDecryptValues(inputs, { enabled: on });
  useEffect(() => {
    if (!q.data) return;
    const ranks: Record<number, number> = {};
    for (const pc of pieces) {
      const v = q.data[pc.rank];
      if (v !== undefined) ranks[pc.index] = Number(v);
    }
    onDone(ranks);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data]);
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brass/40 bg-brass/[.06] px-4 py-3 text-sm">
      <p className="text-muted">This browser doesn&apos;t have your ranks. Only you can decrypt them.</p>
      <button onClick={() => (on ? q.refetch() : setOn(true))} disabled={on && q.isFetching} className="rounded-full bg-brass px-4 py-1.5 text-xs font-bold text-ink hover:bg-[#ffe055] disabled:opacity-60">
        {on && q.isFetching ? "Decrypting…" : q.error ? "Try again" : "Show my ranks (1 signature)"}
      </button>
      {q.error && <p className="w-full text-xs text-loss">{errMsg(q.error)}</p>}
    </div>
  );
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
  return <main className="mx-auto max-w-[1200px] px-4 py-4 sm:px-6">{children}</main>;
}

export const _cols = COLS;
