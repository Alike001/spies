/**
 * Practice engine: the full Spies rules running in the browser, with a computer opponent.
 * It mirrors the on-chain rules in SpiesGame.sol (same board, army, battle table and flag run),
 * but nothing is encrypted: it exists so anyone can learn and play before touching a wallet.
 */
import { ARMY, COLS, ROWS, Verdict, judge, neighbours, randomSetup, rowOf, type Rank, type VerdictCode } from "./game";

export type PPiece = { id: number; side: 0 | 1; rank: Rank; sq: number; alive: boolean };
export type PBattle = { attacker: number; defender: number; verdict: VerdictCode };
export type PMove = { side: 0 | 1; piece: number; from: number; to: number; battle?: PBattle };
export type PWinReason = "flag-captured" | "flag-lost" | "flag-run" | "no-moves" | "resign";
export type PState = { pieces: PPiece[]; turn: 0 | 1; history: PMove[]; winner: 0 | 1 | null; reason?: PWinReason };

/** Builds a game from a player layout (squares → ranks for side 0) and a random computer army. */
export function newPractice(layout: Map<number, Rank>, rand: () => number = Math.random): PState {
  const bot = randomSetup(1, rand);
  const pieces: PPiece[] = [];
  [...layout].forEach(([sq, rank], i) => pieces.push({ id: i, side: 0, rank, sq, alive: true }));
  bot.squares.forEach((sq, i) => pieces.push({ id: ARMY + i, side: 1, rank: bot.ranks[i], sq, alive: true }));
  return { pieces, turn: 0, history: [], winner: null };
}

export const pieceAt = (s: PState, sq: number) => s.pieces.find((p) => p.alive && p.sq === sq);

/** Squares a piece may step to: orthogonal neighbours that are empty or hold an enemy. */
export function targetsOf(s: PState, id: number): number[] {
  const p = s.pieces[id];
  if (!p?.alive) return [];
  return neighbours(p.sq).filter((t) => {
    const o = pieceAt(s, t);
    return !o || o.side !== p.side;
  });
}

const farRow = (side: 0 | 1) => (side === 0 ? ROWS - 1 : 0);
const flagOf = (s: PState, side: 0 | 1) => s.pieces.find((p) => p.side === side && p.rank === 0);
const threatened = (s: PState, sq: number, side: 0 | 1) => neighbours(sq).some((t) => pieceAt(s, t)?.side === 1 - side);

/** True when `side`'s Flag has an enemy piece next to it (the "check" of Spies). */
export function flagInDanger(s: PState, side: 0 | 1): boolean {
  const f = flagOf(s, side);
  return !!f?.alive && threatened(s, f.sq, side);
}

function finish(s: PState, winner: 0 | 1, reason: PWinReason): PState {
  return { ...s, winner, reason };
}

/** Applies one move (and its battle, if any) and passes the turn. Pure: returns a new state. */
export function applyMove(s: PState, id: number, to: number): { state: PState; battle?: PBattle } {
  if (s.winner !== null) throw new Error("game over");
  const me = s.pieces[id];
  if (!me || me.side !== s.turn || !targetsOf(s, id).includes(to)) throw new Error("illegal move");
  const pieces = s.pieces.map((p) => ({ ...p }));
  const a = pieces[id];
  const from = a.sq;
  const d = pieces.find((p) => p.alive && p.sq === to);
  let battle: PBattle | undefined;
  if (d) {
    const verdict = judge(a.rank, d.rank);
    battle = { attacker: a.id, defender: d.id, verdict };
    if (verdict === Verdict.AttackerWins || verdict === Verdict.FlagCaptured) {
      d.alive = false;
      a.sq = to;
    } else if (verdict === Verdict.DefenderWins || verdict === Verdict.AttackerFlagLost) {
      a.alive = false;
    } else {
      a.alive = false;
      d.alive = false;
    }
  } else {
    a.sq = to;
  }
  let next: PState = { pieces, turn: (1 - s.turn) as 0 | 1, history: [...s.history, { side: s.turn, piece: id, from, to, battle }], winner: null };
  if (battle?.verdict === Verdict.FlagCaptured) return { state: finish(next, s.turn, "flag-captured"), battle };
  if (battle?.verdict === Verdict.AttackerFlagLost) return { state: finish(next, (1 - s.turn) as 0 | 1, "flag-lost"), battle };
  // Flag run: a Flag that stands on the far row with no enemy beside it wins (checked for both sides).
  for (const side of [s.turn, 1 - s.turn] as (0 | 1)[]) {
    const f = flagOf(next, side);
    if (f?.alive && rowOf(f.sq) === farRow(side) && !threatened(next, f.sq, side)) return { state: finish(next, side, "flag-run"), battle };
  }
  if (!hasMoves(next, next.turn)) next = finish(next, s.turn, "no-moves");
  return { state: next, battle };
}

export function hasMoves(s: PState, side: 0 | 1) {
  return s.pieces.some((p) => p.alive && p.side === side && targetsOf(s, p.id).length > 0);
}

/**
 * The computer's move. It knows its own ranks, never yours: it reasons only from what a human
 * opponent could see (positions, and which of your pieces survived battles).
 */
export function botMove(s: PState, rand: () => number = Math.random): { id: number; to: number } | null {
  const side = s.turn;
  const forward = side === 0 ? 1 : -1;
  // Pieces of yours that have already won a battle look strong; the bot keeps its officers away.
  const proven = new Set<number>();
  for (const m of s.history) {
    if (!m.battle) continue;
    const { attacker, defender, verdict } = m.battle;
    if (verdict === Verdict.AttackerWins && s.pieces[attacker].side !== side) proven.add(attacker);
    if (verdict === Verdict.DefenderWins && s.pieces[defender].side !== side) proven.add(defender);
  }
  let best: { id: number; to: number; score: number } | null = null;
  for (const p of s.pieces) {
    if (!p.alive || p.side !== side) continue;
    for (const to of targetsOf(s, p.id)) {
      const enemy = pieceAt(s, to);
      const dr = (rowOf(to) - rowOf(p.sq)) * forward;
      let score = rand() * 2.2;
      if (p.rank === 0) score -= rowOf(to) === farRow(side) && !threatened(s, to, side) ? -50 : 6; // the flag stays home unless it can win
      if (enemy) {
        const strength = p.rank === 1 ? 7 : p.rank; // a spy hunts officers
        score += proven.has(enemy.id) ? strength - 10 : strength * 0.55 - 1.5;
        if (enemy.rank === 0) score += 0; // unknown to the bot: no cheating
      } else {
        score += dr > 0 ? 1.4 + (p.rank === 2 ? 0.8 : 0) : dr < 0 ? -0.8 : 0.1;
        if (threatened(s, to, side) && p.rank >= 7) score -= 1.2;
      }
      // Defend: if our flag is in danger, attacking its neighbours matters most.
      const flag = flagOf(s, side);
      if (enemy && flag?.alive && neighbours(flag.sq).includes(to)) score += 6;
      if (!best || score > best.score) best = { id: p.id, to, score };
    }
  }
  return best && { id: best.id, to: best.to };
}

/** Chess-style square name: files a–i left to right, ranks 1–8 from Gold's back row. */
export const squareName = (sq: number) => `${"abcdefghi"[sq % COLS]}${Math.floor(sq / COLS) + 1}`;
