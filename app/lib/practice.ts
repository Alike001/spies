/**
 * Practice engine: the full Spies rules running in the browser, with a computer opponent.
 * It mirrors the on-chain rules in SpiesGame.sol (same board, army, battle table and flag run),
 * but nothing is encrypted: it exists so anyone can learn and play before touching a wallet.
 */
import { ARMY, COLS, LEGAL_ARMY, ROWS, Verdict, judge, neighbours, randomSetup, rowOf, type Rank, type VerdictCode } from "./game";
import { deduce } from "./intel";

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
 * opponent could see: where your pieces stand, which of them have moved, and the public verdicts
 * of past battles (the same "field intel" the player gets). It weighs each move by the odds of
 * winning a fight, steps away from pieces that have proven strong, protects its Flag, and does
 * not shuffle one piece back and forth.
 */
const VALUE = (r: Rank) => (r === 0 ? 1000 : r === 1 ? 7 : r);

/** What the bot may believe about each enemy piece: candidate ranks weighted by the army count. */
function beliefs(s: PState, side: 0 | 1) {
  const mine = (id: number) => s.pieces[id].side === side;
  const myRanks: Record<number, number> = {};
  for (const p of s.pieces) if (p.side === side) myRanks[p.id] = p.rank;
  const known = deduce(
    s.history.filter((m) => m.battle).map((m) => m.battle!),
    myRanks,
    mine,
  );
  const moved = new Set(s.history.filter((m) => m.side !== side).map((m) => m.piece));
  const count = (r: Rank) => LEGAL_ARMY.filter((x) => x === r).length;
  return (enemy: PPiece) => {
    const cands = known[enemy.id] ?? (Array.from({ length: 15 }, (_, r) => r) as Rank[]);
    // A piece that has moved is very unlikely to be a Flag (it only moves to make a run).
    return cands.map((r) => ({ r, w: count(r) * (r === 0 && moved.has(enemy.id) ? 0.05 : 1) })).filter((c) => c.w > 0);
  };
}

/** Expected gain of `mine` attacking a piece whose rank follows `dist`. */
function attackValue(rank: Rank, dist: { r: Rank; w: number }[]) {
  let total = 0, gain = 0, flag = 0;
  for (const { r, w } of dist) {
    total += w;
    const v = judge(rank, r);
    if (v === Verdict.FlagCaptured) { gain += w * 1000; flag += w; }
    else if (v === Verdict.AttackerWins) gain += w * VALUE(r);
    else if (v === Verdict.DefenderWins) gain -= w * VALUE(rank);
    else if (v === Verdict.BothFall) gain += w * (VALUE(r) - VALUE(rank));
    else if (v === Verdict.AttackerFlagLost) gain -= w * 1000;
  }
  return { ev: total ? gain / total : 0, flagOdds: total ? flag / total : 0 };
}

/** Expected loss if an enemy with rank `dist` attacks `rank` standing on a square. */
function exposure(rank: Rank, dist: { r: Rank; w: number }[]) {
  let total = 0, loss = 0;
  for (const { r, w } of dist) {
    total += w;
    const v = judge(r, rank);
    if (v === Verdict.AttackerWins || v === Verdict.FlagCaptured) loss += w * VALUE(rank);
    else if (v === Verdict.BothFall) loss += w * (VALUE(rank) - VALUE(r)) * 0.5;
  }
  return total ? loss / total : 0;
}

export function botMove(s: PState, rand: () => number = Math.random): { id: number; to: number } | null {
  const side = s.turn;
  const forward = side === 0 ? 1 : -1;
  const believe = beliefs(s, side);
  const enemiesNear = (sq: number, skip?: number) =>
    neighbours(sq).map((t) => pieceAt(s, t)).filter((e): e is PPiece => !!e && e.side !== side && e.id !== skip);
  const danger = (rank: Rank, sq: number, skip?: number) =>
    enemiesNear(sq, skip).reduce((a, e) => Math.max(a, exposure(rank, believe(e))), 0);
  const flag = flagOf(s, side);
  const last = [...s.history].reverse().find((m) => m.side === side);
  const recent = s.history.filter((m) => m.side === side).slice(-8);
  const movedEnemy = new Set(s.history.filter((m) => m.side !== side).map((m) => m.piece));

  let best: { id: number; to: number; score: number } | null = null;
  for (const p of s.pieces) {
    if (!p.alive || p.side !== side) continue;
    const here = danger(p.rank, p.sq);
    for (const to of targetsOf(s, p.id)) {
      const enemy = pieceAt(s, to);
      let score = rand() * 0.6;
      if (p.rank === 0) {
        // The Flag stays home unless it can finish a run untouched.
        score += rowOf(to) === farRow(side) && !threatened(s, to, side) ? 5000 : -40;
      }
      if (enemy) {
        const { ev, flagOdds } = attackValue(p.rank, believe(enemy));
        // Probing an unknown piece with a cheap piece is worth it: the verdict is intel.
        const info = p.rank <= 4 ? 2.5 : 0;
        score += ev * 0.8 + flagOdds * 120 + info;
        // Clearing an attacker off our Flag matters most.
        if (flag?.alive && neighbours(flag.sq).includes(to)) score += 25;
        // A won square may itself be exposed afterwards.
        score -= danger(p.rank, to, enemy.id) * 0.4;
      } else {
        const dr = (rowOf(to) - rowOf(p.sq)) * forward;
        // Low ranks scout forward; officers advance only into quiet squares.
        score += dr > 0 ? (p.rank <= 4 ? 1.3 : 0.6) : dr < 0 ? -0.6 : -0.7; // sideways drifting reads as aimless
        score += (here - danger(p.rank, to)) * (p.rank >= 9 ? 0.9 : 0.35); // step out of danger, not into it
        // Hunt: close in on enemy pieces that never moved (the Flag is one of them).
        const dist = (a: number, b: number) => Math.abs(rowOf(a) - rowOf(b)) + Math.abs((a % COLS) - (b % COLS));
        const still = s.pieces.filter((e) => e.alive && e.side !== side && !movedEnemy.has(e.id));
        if (still.length) {
          const before = Math.min(...still.map((e) => dist(p.sq, e.sq)));
          const after = Math.min(...still.map((e) => dist(to, e.sq)));
          score += (before - after) * (p.rank <= 6 ? 0.9 : 0.5);
        }
        // Keep a guard near our own Flag.
        if (flag?.alive && neighbours(flag.sq).includes(p.sq) && p.rank >= 5) score -= 2;
      }
      // No shuffling: never undo the last move, and avoid squares this piece just left.
      if (last && last.piece === p.id && last.from === to) score -= 6;
      if (recent.some((h) => h.piece === p.id && h.from === to)) score -= 2.5;
      if (!best || score > best.score) best = { id: p.id, to, score };
    }
  }
  return best && { id: best.id, to: best.to };
}

/** Chess-style square name: files a–i left to right, ranks 1–8 from Gold's back row. */
export const squareName = (sq: number) => `${"abcdefghi"[sq % COLS]}${Math.floor(sq / COLS) + 1}`;
