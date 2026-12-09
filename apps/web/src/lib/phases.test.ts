import { describe, expect, it } from "vitest";
import { byPhaseThenPosition, groupByPhase, phaseOf } from "./phases";

describe("day phases", () => {
  it("treats unknown or missing phases as the main workout", () => {
    expect(phaseOf(null)).toBe("main");
    expect(phaseOf("nonsense")).toBe("main");
    expect(phaseOf("warm_up")).toBe("warm_up");
  });
  it("orders stretch, warm-up, main, cool-down, stretch, then by position", () => {
    const items = [
      { id: "squat", phase: "main", position: 1 },
      { id: "hamstring", phase: "stretch_end", position: 5 },
      { id: "jacks", phase: "warm_up", position: 3 },
      { id: "walk", phase: "cool_down", position: 4 },
      { id: "catcow", phase: "stretch_start", position: 2 },
      { id: "skip", phase: "warm_up", position: 2 },
    ];
    expect([...items].sort(byPhaseThenPosition).map((i) => i.id)).toEqual(["catcow", "skip", "jacks", "squat", "walk", "hamstring"]);
  });
  it("groups by phase and drops empty ones", () => {
    const g = groupByPhase([{ phase: "main" }, { phase: "warm_up" }, { phase: null }]);
    expect(g.map((x) => [x.phase, x.items.length])).toEqual([["warm_up", 1], ["main", 2]]);
  });
});
