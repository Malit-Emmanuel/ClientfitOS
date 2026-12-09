import { describe, expect, it } from "vitest";
import { orderBySuperset } from "./phases";

describe("orderBySuperset", () => {
  it("moves superset partners next to the first one", () => {
    const letters: Record<string, string> = { lunge: "A", curl: "A" };
    expect(orderBySuperset(["squat", "lunge", "press", "curl"], (id) => letters[id] ?? "")).toEqual(["squat", "lunge", "curl", "press"]);
  });
  it("leaves the order alone without supersets", () => {
    expect(orderBySuperset(["a", "b", "c"], () => "")).toEqual(["a", "b", "c"]);
  });
});
