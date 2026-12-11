/**
 * Saved formations: a layout stored relative to the player's own side (depth from the back row,
 * column as seen from their seat), so one saved army works whether you play Gold or Steel.
 * Kept in this browser only; nothing leaves the device.
 */
import { COLS, ROWS, isLegalArmy, sq, type Rank } from "./game";

const KEY = "spies.formation";
type Saved = { d: number; c: number; r: Rank }[];

export function toSaved(side: 0 | 1, layout: Map<number, Rank>): Saved {
  return [...layout].map(([s, r]) => {
    const row = Math.floor(s / COLS);
    const col = s % COLS;
    return { d: side === 0 ? row : ROWS - 1 - row, c: side === 0 ? col : COLS - 1 - col, r };
  });
}

export function fromSaved(side: 0 | 1, saved: Saved): Map<number, Rank> {
  return new Map(saved.map(({ d, c, r }) => [side === 0 ? sq(d, c) : sq(ROWS - 1 - d, COLS - 1 - c), r]));
}

export function isValidSaved(saved: unknown): saved is Saved {
  if (!Array.isArray(saved) || saved.length !== 21) return false;
  const ok = saved.every((x) => x && Number.isInteger(x.d) && x.d >= 0 && x.d < 3 && Number.isInteger(x.c) && x.c >= 0 && x.c < COLS);
  const unique = new Set(saved.map((x: { d: number; c: number }) => `${x.d}:${x.c}`)).size === 21;
  return ok && unique && isLegalArmy(saved.map((x: { r: Rank }) => x.r));
}

export function saveFormation(side: 0 | 1, layout: Map<number, Rank>) {
  localStorage.setItem(KEY, JSON.stringify(toSaved(side, layout)));
}

export function loadFormation(side: 0 | 1): Map<number, Rank> | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return isValidSaved(raw) ? fromSaved(side, raw) : null;
  } catch {
    return null;
  }
}
