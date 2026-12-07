import { describe, expect, it } from "vitest";
import { groupByBodyPart, isBodyPart } from "./exercise-groups";

describe("groupByBodyPart", () => {
  it("puts warm-up first, keeps library order and drops empty groups", () => {
    const groups = groupByBodyPart([
      { name: "Front Squat", body_part: "legs" },
      { name: "Arm Circles", body_part: "warm_up" },
      { name: "Incline Bench", body_part: "chest" },
      { name: "Mystery", body_part: null },
    ]);
    expect(groups.map((g) => g.key)).toEqual(["warm_up", "chest", "legs", "none"]);
  });
  it("only accepts known body parts", () => {
    expect(isBodyPart("chest")).toBe(true);
    expect(isBodyPart("neck")).toBe(false);
  });
});
