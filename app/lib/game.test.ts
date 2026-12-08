import { describe, expect, it } from "vitest";
import { judge, Verdict, isLegalArmy, LEGAL_ARMY, randomSetup, isHome, adjacent, neighbours, sq, verdictText } from "./game";

describe("judge (mirrors the on-chain Arbiter)", () => {
  const cases: [number, number, number][] = [
    [14, 13, Verdict.AttackerWins],
    [3, 6, Verdict.DefenderWins],
    [7, 7, Verdict.BothFall],
    [1, 14, Verdict.AttackerWins],
    [14, 1, Verdict.DefenderWins],
    [1, 2, Verdict.DefenderWins],
    [2, 1, Verdict.AttackerWins],
    [1, 1, Verdict.BothFall],
    [2, 0, Verdict.FlagCaptured],
    [0, 0, Verdict.FlagCaptured],
    [0, 2, Verdict.AttackerFlagLost],
  ];
  for (const [a, d, v] of cases) it(`${a} vs ${d} → ${v}`, () => expect(judge(a, d)).toBe(v));
});

describe("army helpers", () => {
  it("the legal army has 21 pieces", () => expect(LEGAL_ARMY).toHaveLength(21));
  it("isLegalArmy accepts permutations and rejects swaps", () => {
    expect(isLegalArmy([...LEGAL_ARMY].reverse())).toBe(true);
    const bad = [...LEGAL_ARMY];
    bad[3] = 14;
    expect(isLegalArmy(bad)).toBe(false);
  });
  it("randomSetup gives a legal army on distinct home squares", () => {
    for (const side of [0, 1] as const) {
      const { squares, ranks } = randomSetup(side);
      expect(isLegalArmy(ranks)).toBe(true);
      expect(new Set(squares).size).toBe(21);
      squares.forEach((s) => expect(isHome(side, s)).toBe(true));
    }
  });
  it("adjacency is orthogonal and doesn't wrap rows", () => {
    expect(adjacent(sq(2, 2), sq(3, 2))).toBe(true);
    expect(adjacent(sq(2, 8), sq(3, 0))).toBe(false);
    expect(adjacent(sq(2, 8), sq(2, 9 - 9 + 0))).toBe(false);
    expect(neighbours(sq(0, 0)).sort()).toEqual([1, 9]);
  });
  it("verdict text depends on your side", () => {
    expect(verdictText(Verdict.AttackerWins, "attacker")).toBe("VICTORY");
    expect(verdictText(Verdict.AttackerWins, "defender")).toBe("DEFEATED");
  });
});
