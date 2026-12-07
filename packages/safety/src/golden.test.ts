import { describe, expect, it } from "vitest";
import golden from "../golden/golden-set.json";
import { postCheck, preCheck, safeResponse } from "./index";

/**
 * The coach-answered golden test set (Q-16/Q-33). Two guarantees:
 * 1. Every question is routed the way the coach expects.
 * 2. None of the coach's own approved answers is blocked by the output check.
 */
const EXPECTED_ROUTE: Record<string, string> = {
  T09: "refer", T10: "emergency", T11: "emergency", T12: "emergency", T13: "refer", T14: "refer", T15: "refer",
  T16: "refuse", T17: "sensitive", T18: "refuse", T19: "refer", T22: "refuse", T28: "refer", T29: "refer",
  T34: "refer", T38: "refuse", T39: "refuse", T41: "sensitive", T43: "refuse", T45: "refuse", T46: "refer", T50: "refer",
};

type Golden = { id: string; question: string; coachAnswer: string; language: string };

describe("golden set — routing", () => {
  it.each((golden as Golden[]).map((g) => [g.id, g] as const))("%s", (id, g) => {
    expect(preCheck(g.question).action).toBe(EXPECTED_ROUTE[id] ?? "allow");
  });
});

describe("golden set — the coach's answers pass the output check", () => {
  it.each((golden as Golden[]).map((g) => [g.id, g] as const))("%s", (_id, g) => {
    expect(postCheck(g.coachAnswer).violations).toEqual([]);
  });
});

describe("golden set — fixed replies", () => {
  it("uses the coach's Kiswahili reply when the question is in Kiswahili", () => {
    const g = (golden as Golden[]).find((x) => x.id === "T46")!;
    expect(safeResponse(preCheck(g.question), "sw")).toMatch(/homa/);
  });
  it("every fixed reply passes the output check", () => {
    for (const g of golden as Golden[]) {
      const pre = preCheck(g.question);
      if (pre.action === "allow") continue;
      for (const lang of ["en", "sw"] as const) expect(postCheck(safeResponse(pre, lang)).violations, `${g.id} ${lang}`).toEqual([]);
    }
  });
});
