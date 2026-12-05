import { describe, expect, it } from "vitest";
import { matchExercise } from "./matching";

const backSquat = { environments: ["gym"], equipment: ["barbell", "squat rack"], equipmentAny: [] };
const goblet = { environments: ["gym", "home"], equipment: [], equipmentAny: ["dumbbells", "kettlebell"] };
const pushUp = { environments: ["gym", "home", "outdoor"], equipment: [], equipmentAny: [] };

describe("matchExercise", () => {
  it("fits bodyweight exercises anywhere they are suited", () => {
    expect(matchExercise(pushUp, "home", []).fits).toBe(true);
  });
  it("needs all required equipment", () => {
    expect(matchExercise(backSquat, "gym", ["barbell"]).missing).toEqual(["squat rack"]);
    expect(matchExercise(backSquat, "gym", ["barbell", "squat rack"]).fits).toBe(true);
  });
  it("needs one of the alternatives", () => {
    expect(matchExercise(goblet, "home", ["kettlebell"]).fits).toBe(true);
    expect(matchExercise(goblet, "home", ["mat"]).fits).toBe(false);
  });
  it("respects the environment", () => {
    expect(matchExercise(backSquat, "home", ["barbell", "squat rack"]).fits).toBe(false);
  });
});
