import { describe, expect, it } from "vitest";
import { fromSaved, isValidSaved, toSaved } from "./formation";
import { randomSetup } from "./game";

describe("formation", () => {
  it("round-trips a layout for the same side", () => {
    const r = randomSetup(0);
    const layout = new Map(r.squares.map((s, i) => [s, r.ranks[i]]));
    expect(fromSaved(0, toSaved(0, layout))).toEqual(layout);
  });

  it("a Gold formation lands in Steel's home rows, mirrored to the same view", () => {
    const r = randomSetup(0);
    const saved = toSaved(0, new Map(r.squares.map((s, i) => [s, r.ranks[i]])));
    const steel = fromSaved(1, saved);
    for (const s of steel.keys()) expect(Math.floor(s / 9)).toBeGreaterThanOrEqual(5);
    expect(toSaved(1, steel)).toEqual(saved);
  });

  it("rejects illegal or malformed formations", () => {
    const r = randomSetup(0);
    const saved = toSaved(0, new Map(r.squares.map((s, i) => [s, r.ranks[i]])));
    expect(isValidSaved(saved)).toBe(true);
    expect(isValidSaved(saved.slice(1))).toBe(false);
    expect(isValidSaved(saved.map((x) => ({ ...x, r: 14 })))).toBe(false);
    expect(isValidSaved("nope")).toBe(false);
  });
});
