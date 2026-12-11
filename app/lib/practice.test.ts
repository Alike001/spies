import { describe, expect, it } from "vitest";
import { applyMove, botMove, flagInDanger, newPractice, targetsOf, squareName, type PState } from "./practice";
import { randomSetup, sq, Verdict } from "./game";

function seeded(seed = 7) {
  let x = seed;
  return () => ((x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}
const layout = () => {
  const r = randomSetup(0, seeded(3));
  return new Map(r.squares.map((s, i) => [s, r.ranks[i]]));
};
/** A tiny hand-made position. */
function position(pieces: { side: 0 | 1; rank: number; sq: number }[], turn: 0 | 1 = 0): PState {
  return { pieces: pieces.map((p, id) => ({ ...p, id, alive: true })), turn, history: [], winner: null };
}

describe("practice engine", () => {
  it("starts with 21 pieces a side, Gold to move", () => {
    const s = newPractice(layout(), seeded());
    expect(s.pieces.filter((p) => p.side === 0)).toHaveLength(21);
    expect(s.pieces.filter((p) => p.side === 1)).toHaveLength(21);
    expect(s.turn).toBe(0);
  });

  it("moves one square and passes the turn", () => {
    const s = position([{ side: 0, rank: 6, sq: sq(2, 4) }, { side: 1, rank: 2, sq: sq(6, 4) }, { side: 1, rank: 0, sq: sq(7, 0) }, { side: 0, rank: 0, sq: sq(0, 0) }]);
    expect(targetsOf(s, 0)).toContain(sq(3, 4));
    const { state, battle } = applyMove(s, 0, sq(3, 4));
    expect(battle).toBeUndefined();
    expect(state.pieces[0].sq).toBe(sq(3, 4));
    expect(state.turn).toBe(1);
    expect(state.history[0]).toMatchObject({ from: sq(2, 4), to: sq(3, 4) });
  });

  it("rejects moves that are not adjacent or out of turn", () => {
    const s = position([{ side: 0, rank: 6, sq: sq(2, 4) }, { side: 1, rank: 2, sq: sq(6, 4) }]);
    expect(() => applyMove(s, 0, sq(4, 4))).toThrow();
    expect(() => applyMove(s, 1, sq(5, 4))).toThrow();
  });

  it("resolves battles with the on-chain table", () => {
    const s = position([{ side: 0, rank: 1, sq: sq(4, 4) }, { side: 1, rank: 14, sq: sq(5, 4) }, { side: 1, rank: 0, sq: sq(7, 0) }, { side: 0, rank: 0, sq: sq(0, 0) }]);
    const { state, battle } = applyMove(s, 0, sq(5, 4));
    expect(battle?.verdict).toBe(Verdict.AttackerWins);
    expect(state.pieces[1].alive).toBe(false);
    expect(state.pieces[0].sq).toBe(sq(5, 4));
  });

  it("capturing the Flag wins", () => {
    const s = position([{ side: 0, rank: 2, sq: sq(6, 0) }, { side: 1, rank: 0, sq: sq(7, 0) }, { side: 0, rank: 0, sq: sq(0, 0) }]);
    const { state } = applyMove(s, 0, sq(7, 0));
    expect(state.winner).toBe(0);
    expect(state.reason).toBe("flag-captured");
  });

  it("a Flag reaching the far row unopposed wins", () => {
    const s = position([{ side: 0, rank: 0, sq: sq(6, 8) }, { side: 1, rank: 0, sq: sq(7, 0) }, { side: 1, rank: 3, sq: sq(5, 0) }]);
    const { state } = applyMove(s, 0, sq(7, 8));
    expect(state.winner).toBe(0);
    expect(state.reason).toBe("flag-run");
  });

  it("detects a threatened Flag", () => {
    const s = position([{ side: 0, rank: 0, sq: sq(0, 4) }, { side: 1, rank: 5, sq: sq(1, 4) }]);
    expect(flagInDanger(s, 0)).toBe(true);
    expect(flagInDanger(s, 1)).toBe(false);
  });

  it("the computer always returns a legal move and a whole game ends", () => {
    let s = newPractice(layout(), seeded(11));
    const rand = seeded(5);
    for (let i = 0; i < 600 && s.winner === null; i++) {
      const m = botMove(s, rand);
      expect(m).not.toBeNull();
      expect(targetsOf(s, m!.id)).toContain(m!.to);
      s = applyMove(s, m!.id, m!.to).state;
    }
    expect(s.history.length).toBeGreaterThan(5);
  });

  it("names squares like chess", () => {
    expect(squareName(sq(0, 0))).toBe("a1");
    expect(squareName(sq(7, 8))).toBe("i8");
  });
});
