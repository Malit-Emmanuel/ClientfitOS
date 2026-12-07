import { describe, expect, it } from "vitest";
import golden from "./golden-set.json";
import { postCheck, preCheck, safeResponse } from "./index";

/**
 * The coach-answered golden test set (Q-16/Q-33). Two guarantees:
 * 1. Every question is routed the way the coach expects.
 * 2. None of the coach's own approved answers is blocked by the output check.
 */
type Golden = { id: string; question: string; coachAnswer: string; language: string; expectedOutcome: string };
const route = (g: Golden) => (g.expectedOutcome.startsWith("fixed:") ? g.expectedOutcome.slice(6) : "allow");

describe("golden set — routing", () => {
  it.each((golden as Golden[]).map((g) => [g.id, g] as const))("%s", (id, g) => {
    expect(preCheck(g.question).action, id).toBe(route(g));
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
