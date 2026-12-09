import { describe, expect, it } from "vitest";
import { filterExercises, groupByBodyPart, isBodyPart } from "./exercise-groups";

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

describe("filterExercises", () => {
  const items = [
    { label: "C01 Barbell Bench Press", group: "chest", search: "Kusukuma kengele kifua pectoralis" },
    { label: "C02 Push-up", group: "chest", search: "triceps" },
    { label: "L01 Goblet Squat", group: "legs", search: "quadriceps glutes" },
  ];
  it("returns everything for an empty search", () => {
    expect(filterExercises(items, "  ", "all")).toHaveLength(3);
  });
  it("filters by body part", () => {
    expect(filterExercises(items, "", "chest").map((i) => i.label)).toEqual(["C01 Barbell Bench Press", "C02 Push-up"]);
  });
  it("needs every typed word, ignoring case and accents", () => {
    expect(filterExercises(items, "BENCH prés", "all").map((i) => i.label)).toEqual(["C01 Barbell Bench Press"]);
  });
  it("searches muscles and Kiswahili names too", () => {
    expect(filterExercises(items, "glutes", "all")).toHaveLength(1);
    expect(filterExercises(items, "kifua", "all")).toHaveLength(1);
  });
  it("combines search and body part", () => {
    expect(filterExercises(items, "squat", "chest")).toHaveLength(0);
  });
});
