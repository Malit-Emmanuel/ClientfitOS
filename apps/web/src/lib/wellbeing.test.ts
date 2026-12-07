import { describe, expect, it } from "vitest";
import { averages, coachingPrompts, type CheckIn } from "./wellbeing";

const c = (p: Partial<CheckIn>): CheckIn => ({ checkedAt: new Date(), sleepHours: 7, sleepQuality: 4, energy: 4, stress: 2, soreness: 2, mood: 4, recovery: 4, ...p });

describe("wellbeing", () => {
  it("averages ignoring blanks", () => {
    expect(averages([c({ energy: 2 }), c({ energy: 4 }), c({ energy: null })]).energy).toBe(3);
  });
  it("needs three check-ins before prompting", () => {
    expect(coachingPrompts([c({ energy: 1 }), c({ energy: 1 })])).toEqual([]);
  });
  it("prompts on three low-recovery check-ins", () => {
    expect(coachingPrompts([c({ recovery: 2 }), c({ recovery: 1 }), c({ recovery: 2 })]).map((p) => p.key)).toEqual(["recovery"]);
  });
  it("prompts on short sleep and high soreness", () => {
    const keys = coachingPrompts([c({ sleepHours: 5, soreness: 4 }), c({ sleepHours: 5.5, soreness: 5 }), c({ sleepHours: 4, soreness: 4 })]).map((p) => p.key);
    expect(keys).toEqual(["sleep", "soreness"]);
  });
  it("does not prompt when one check-in breaks the pattern", () => {
    expect(coachingPrompts([c({ recovery: 2 }), c({ recovery: 4 }), c({ recovery: 2 })])).toEqual([]);
  });
});
