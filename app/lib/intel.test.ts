import { describe as suite, expect, it } from "vitest";
import { deduce, describe } from "./intel";
import { Verdict } from "./game";

const mine = (p: number) => p < 21;

suite("deduce", () => {
  it("an enemy that holds against my Captain outranks it or is a Spy", () => {
    const out = deduce([{ attacker: 3, defender: 30, verdict: Verdict.DefenderWins }], { 3: 6 }, mine);
    expect(out[30]).toEqual([1, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(describe(out[30])).toBe("MAJ+ / SPY");
  });

  it("an enemy that beats my attacking Spy is a Private", () => {
    const out = deduce([{ attacker: 2, defender: 25, verdict: Verdict.DefenderWins }], { 2: 1 }, mine);
    expect(out[25]).toEqual([2]);
    expect(describe(out[25])).toBe("PVT");
  });

  it("an enemy attacker that beats my Sergeant is above it or a Spy", () => {
    const out = deduce([{ attacker: 40, defender: 5, verdict: Verdict.AttackerWins }], { 5: 3 }, mine);
    expect(describe(out[40])).toBe("2LT+ / SPY");
  });

  it("intersects several battles", () => {
    const out = deduce(
      [
        { attacker: 3, defender: 30, verdict: Verdict.DefenderWins }, // > CPT or spy
        { attacker: 30, defender: 4, verdict: Verdict.AttackerWins }, // beats my Private: >= SGT, or flag-vs? no
        { attacker: 6, defender: 30, verdict: Verdict.DefenderWins }, // holds vs my Colonel
      ],
      { 3: 6, 4: 2, 6: 9 },
      mine,
    );
    expect(describe(out[30])).toBe("★+");
  });

  it("ignores battles where my rank is unknown or no enemy is involved", () => {
    expect(deduce([{ attacker: 3, defender: 30, verdict: Verdict.DefenderWins }], {}, mine)).toEqual({});
    expect(deduce([{ attacker: 3, defender: 4, verdict: Verdict.BothFall }], { 3: 6, 4: 6 }, mine)).toEqual({});
  });

  it("describe returns nothing for no information", () => {
    expect(describe(undefined)).toBeUndefined();
    expect(describe(Array.from({ length: 15 }, (_, i) => i))).toBeUndefined();
  });

  it("describe uses an upper bound when only low ranks remain", () => {
    expect(describe([0, 2, 3, 4])).toBe("≤ 2LT");
  });
});
