/** Pure game helpers shared by the UI. Mirrors contracts/contracts/SpiesGame.sol + kit/Arbiter.sol. */

export const COLS = 9;
export const ROWS = 8;
export const SQUARES = 72;
export const ARMY = 21;

export type Rank = number; // 0..14

export const RANKS: { rank: Rank; name: string; short: string; count: number }[] = [
  { rank: 0, name: "Flag", short: "FLG", count: 1 },
  { rank: 1, name: "Spy", short: "SPY", count: 2 },
  { rank: 2, name: "Private", short: "PVT", count: 6 },
  { rank: 3, name: "Sergeant", short: "SGT", count: 1 },
  { rank: 4, name: "2nd Lieutenant", short: "2LT", count: 1 },
  { rank: 5, name: "1st Lieutenant", short: "1LT", count: 1 },
  { rank: 6, name: "Captain", short: "CPT", count: 1 },
  { rank: 7, name: "Major", short: "MAJ", count: 1 },
  { rank: 8, name: "Lieutenant Colonel", short: "LTC", count: 1 },
  { rank: 9, name: "Colonel", short: "COL", count: 1 },
  { rank: 10, name: "1-Star General", short: "★", count: 1 },
  { rank: 11, name: "2-Star General", short: "★★", count: 1 },
  { rank: 12, name: "3-Star General", short: "★★★", count: 1 },
  { rank: 13, name: "4-Star General", short: "★★★★", count: 1 },
  { rank: 14, name: "5-Star General", short: "★★★★★", count: 1 },
];

export const rankName = (r: Rank) => RANKS[r]?.name ?? "Unknown";
export const rankShort = (r: Rank) => RANKS[r]?.short ?? "?";

/** The legal army as a multiset (21 values). */
export const LEGAL_ARMY: Rank[] = RANKS.flatMap((r) => Array(r.count).fill(r.rank));

export const Verdict = {
  AttackerWins: 0,
  DefenderWins: 1,
  BothFall: 2,
  FlagCaptured: 3,
  AttackerFlagLost: 4,
} as const;
export type VerdictCode = (typeof Verdict)[keyof typeof Verdict];

/** Same rules as Arbiter.battle, in the clear: used by the Verify page to re-check every verdict. */
export function judge(a: Rank, d: Rank): VerdictCode {
  const same = a === d;
  const flagVsFlag = same && a === 0;
  const spySnipes = a === 1 && d >= 3;
  const spyDefends = d === 1 && a >= 3;
  const aWins = (a > d && !spyDefends) || spySnipes || flagVsFlag;
  if (aWins) return d === 0 ? Verdict.FlagCaptured : Verdict.AttackerWins;
  if (same) return Verdict.BothFall;
  return a === 0 ? Verdict.AttackerFlagLost : Verdict.DefenderWins;
}

export function isLegalArmy(ranks: Rank[]): boolean {
  if (ranks.length !== ARMY) return false;
  const want = [...LEGAL_ARMY].sort((x, y) => x - y).join(",");
  return [...ranks].sort((x, y) => x - y).join(",") === want;
}

export const rowOf = (sq: number) => Math.floor(sq / COLS);
export const colOf = (sq: number) => sq % COLS;
export const sq = (row: number, col: number) => row * COLS + col;

export function homeSquares(side: 0 | 1): number[] {
  const rows = side === 0 ? [0, 1, 2] : [5, 6, 7];
  return rows.flatMap((r) => Array.from({ length: COLS }, (_, c) => sq(r, c)));
}

export function isHome(side: 0 | 1, s: number) {
  const r = rowOf(s);
  return s >= 0 && s < SQUARES && (side === 0 ? r < 3 : r >= ROWS - 3);
}

export function adjacent(a: number, b: number) {
  if (b < 0 || b >= SQUARES) return false;
  const dr = Math.abs(rowOf(a) - rowOf(b));
  const dc = Math.abs(colOf(a) - colOf(b));
  return dr + dc === 1;
}

export function neighbours(s: number): number[] {
  return [s - COLS, s + COLS, colOf(s) > 0 ? s - 1 : -1, colOf(s) < COLS - 1 ? s + 1 : -1].filter(
    (t) => t >= 0 && t < SQUARES,
  );
}

/** A sensible random setup: flag on the back row guarded, generals spread, privates up front. */
export function randomSetup(side: 0 | 1, rand: () => number = Math.random): { squares: number[]; ranks: Rank[] } {
  const back = side === 0 ? 0 : 7;
  const mid = side === 0 ? 1 : 6;
  const front = side === 0 ? 2 : 5;
  const shuffle = <T,>(xs: T[]) => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const flagCol = 1 + Math.floor(rand() * 7);
  const placed = new Map<number, Rank>();
  placed.set(sq(back, flagCol), 0);
  const rest = shuffle(LEGAL_ARMY.filter((r) => r !== 0));
  // privates prefer the front row
  const fronts = shuffle(Array.from({ length: COLS }, (_, c) => sq(front, c)));
  const others = shuffle([...Array.from({ length: COLS }, (_, c) => sq(back, c)), ...Array.from({ length: COLS }, (_, c) => sq(mid, c))].filter((s) => !placed.has(s)));
  const privates = rest.filter((r) => r === 2);
  const nonPrivates = rest.filter((r) => r !== 2);
  privates.forEach((r, i) => placed.set(fronts[i], r));
  const remainingSquares = shuffle([...fronts.slice(privates.length), ...others]);
  nonPrivates.forEach((r, i) => placed.set(remainingSquares[i], r));
  const squares = [...placed.keys()];
  return { squares, ranks: squares.map((s) => placed.get(s)!) };
}

export function verdictText(v: VerdictCode, mine: "attacker" | "defender" | "spectator") {
  switch (v) {
    case Verdict.AttackerWins:
      return mine === "attacker" ? "VICTORY" : mine === "defender" ? "DEFEATED" : "ATTACKER WINS";
    case Verdict.DefenderWins:
      return mine === "attacker" ? "DEFEATED" : mine === "defender" ? "HELD THE LINE" : "DEFENDER WINS";
    case Verdict.BothFall:
      return "BOTH FALL";
    case Verdict.FlagCaptured:
      return "FLAG CAPTURED";
    case Verdict.AttackerFlagLost:
      return "FLAG LOST";
  }
}

/** Readable message from any thrown value (viem errors carry a shortMessage). */
export function errMsg(e: unknown): string {
  if (e && typeof e === "object") {
    const o = e as { shortMessage?: string; message?: string };
    return o.shortMessage ?? o.message ?? String(e);
  }
  return String(e);
}
