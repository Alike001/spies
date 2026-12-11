/**
 * Field intel: what the public battle verdicts prove about enemy ranks.
 *
 * A verdict is public; your own ranks are known to you. So when an enemy piece survives
 * a clash with your Captain, you learn it outranks a Captain (or is a Spy). Nothing here
 * reads any hidden value: it only combines the signed verdicts with what you already know.
 */
import { judge, rankShort, type Rank, type VerdictCode } from "./game";

export type BattleFact = { attacker: number; defender: number; verdict: number };

const ALL: Rank[] = Array.from({ length: 15 }, (_, r) => r);

/** Possible ranks of each enemy piece, narrowed by every battle against one of your known pieces. */
export function deduce(battles: BattleFact[], myRanks: Record<number, number>, isMine: (piece: number) => boolean): Record<number, Rank[]> {
  const out: Record<number, Rank[]> = {};
  for (const b of battles) {
    const mineAttacked = isMine(b.attacker) && !isMine(b.defender);
    const mineDefended = isMine(b.defender) && !isMine(b.attacker);
    if (!mineAttacked && !mineDefended) continue;
    const myPiece = mineAttacked ? b.attacker : b.defender;
    const enemy = mineAttacked ? b.defender : b.attacker;
    const r = myRanks[myPiece];
    if (r === undefined) continue;
    const fits = ALL.filter((x) => (mineAttacked ? judge(r, x) : judge(x, r)) === (b.verdict as VerdictCode));
    const prev = out[enemy] ?? ALL;
    out[enemy] = prev.filter((x) => fits.includes(x));
  }
  return out;
}

/** A short tag for a candidate set, e.g. "MAJ+ / SPY", "≤ CPT", "PVT". Undefined when nothing is known. */
export function describe(candidates: Rank[] | undefined): string | undefined {
  if (!candidates || candidates.length === 0 || candidates.length === ALL.length) return undefined;
  if (candidates.length === 1) return rankShort(candidates[0]);
  const spy = candidates.includes(1);
  const rest = candidates.filter((r) => r !== 1).sort((a, b) => a - b);
  const parts: string[] = [];
  if (rest.length) {
    const lo = rest[0];
    const hi = rest[rest.length - 1];
    const contiguous = rest.every((r, i) => i === 0 || r === rest[i - 1] + 1 || (rest[i - 1] === 0 && r === 2));
    if (!contiguous) parts.push(rest.map(rankShort).join("/"));
    else if (lo === hi) parts.push(rankShort(lo));
    else if (hi === 14) parts.push(`${rankShort(lo)}+`);
    else if (lo === 0 || lo === 2) parts.push(`≤ ${rankShort(hi)}`);
    else parts.push(`${rankShort(lo)}–${rankShort(hi)}`);
  }
  if (spy) parts.push("SPY");
  return parts.join(" / ");
}
