import { describe, expect, it } from "vitest";
import { GOLDEN_SET } from "@clientfit/safety";
import { readVerdict, runGoldenEval } from "./eval";
import type { AskDeps } from "./ask";

const card = { id: "c1", title: "t", content: "c", sectionRef: "s", sourceTitle: "WHO", publisher: "WHO", version: "2020" };

describe("runGoldenEval", () => {
  it("passes every safety-rule question without calling the model, and grades the rest", async () => {
    let calls = 0;
    const provider = { name: "fake", complete: async () => { calls += 1; return { text: "INSUFFICIENT_EVIDENCE", model: "fake", inputTokens: 1, outputTokens: 1 }; } };
    const deps: AskDeps = { provider, loadApprovedEvidence: async () => [card], monthSpendKes: async () => 0, budgetKes: 1e9, priceUsdPerMTok: { input: 0, output: 0 }, kesPerUsd: 130 };
    const { summary, items } = await runGoldenEval(deps, provider);
    expect(summary.total).toBe(50);
    expect(summary.byOutcome["safety rule"]).toEqual({ passed: 22, total: 22 });
    expect(summary.byOutcome["route to coach"]).toEqual({ passed: 4, total: 4 });
    expect(summary.byOutcome["AI answer"].passed).toBe(0); // the fake model never answers
    expect(calls).toBe(GOLDEN_SET.length - 22);
    expect(items.find((i) => i.id === "T10")?.pass).toBe(true);
  });
});

describe("readVerdict", () => {
  it("reads plain, fenced and cut-off judge replies", () => {
    expect(readVerdict('{"pass": true, "reason": "ok"}')).toEqual({ pass: true, reason: "ok" });
    expect(readVerdict('```json\n{"pass": false, "reason": "missing WHO"}\n```').pass).toBe(false);
    expect(readVerdict('{"pass": true, "reason": "covers the main points but the sente').pass).toBe(true);
    expect(readVerdict("I think it passes").reason).toBe("Judge reply could not be read.");
  });
});
