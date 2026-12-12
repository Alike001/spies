import { describe, expect, it } from "vitest";
import { buildReplay } from "./replay";
import { Verdict } from "./game";

// Three pieces: 0 (side 0) starts on 10, 1 (side 0) on 11, 2 (side 1) on 30.
describe("buildReplay", () => {
  it("undoes moves to recover the opening and replays a won battle", () => {
    const moves = [
      { side: 0 as const, piece: 0, from: 10, to: 19 },
      { side: 1 as const, piece: 2, from: 30, to: 28 },
      { side: 0 as const, piece: 0, from: 19, to: 28, verdict: Verdict.AttackerWins },
    ];
    const frames = buildReplay([28, 11, 28], moves);
    expect(frames).toHaveLength(4);
    expect(frames[0].squares).toEqual({ 0: 10, 1: 11, 2: 30 });
    expect(frames[3].squares).toEqual({ 0: 28, 1: 11 });
    expect(frames[3].fell).toEqual([2]);
  });

  it("keeps a losing attacker off the board and handles both falling", () => {
    const lose = buildReplay([19, 11, 28], [
      { side: 0, piece: 0, from: 10, to: 19 },
      { side: 0, piece: 0, from: 19, to: 28, verdict: Verdict.DefenderWins },
    ]);
    expect(lose.at(-1)!.squares).toEqual({ 1: 11, 2: 28 });
    const both = buildReplay([10, 11, 19], [{ side: 0, piece: 0, from: 10, to: 19, verdict: Verdict.BothFall }]);
    expect(both.at(-1)!.squares).toEqual({ 1: 11 });
    expect(both.at(-1)!.fell).toEqual([0, 2]);
  });
});
