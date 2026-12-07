import { describe, expect, it, vi } from "vitest";
import { ask, citedCards, type AskDeps } from "./ask";
import type { EvidenceCard } from "./evidence";

const cards: EvidenceCard[] = [
  { id: "c1", title: "Weekly aerobic activity (adults)", content: "Adults benefit from 150 to 300 minutes of moderate-intensity aerobic activity each week.", sectionRef: "Adults 1", sourceTitle: "WHO guidelines", publisher: "World Health Organization", version: "2020" },
  { id: "c2", title: "Strength training days (adults)", content: "Muscle-strengthening activities on 2 or more days a week.", sectionRef: "Adults 2", sourceTitle: "WHO guidelines", publisher: "World Health Organization", version: "2020" },
];

function deps(text: string, over: Partial<AskDeps> = {}): AskDeps {
  return {
    provider: { name: "fake", complete: vi.fn(async () => ({ text, model: "fake-1", inputTokens: 1000, outputTokens: 200 })) },
    loadApprovedEvidence: async () => cards,
    monthSpendKes: async () => 0,
    budgetKes: 2000,
    priceUsdPerMTok: { input: 1, output: 5 },
    kesPerUsd: 130,
    ...over,
  };
}

describe("ask", () => {
  it("answers emergencies with the fixed response and never calls the AI", async () => {
    const d = deps("x");
    const r = await ask({ question: "I have chest pain when I run", language: "en" }, d);
    expect(r.status).toBe("safety_response");
    expect(r.text).toMatch(/999/);
    expect(d.provider!.complete).not.toHaveBeenCalled();
  });

  it("never calls the AI when no evidence is approved", async () => {
    const d = deps("x", { loadApprovedEvidence: async () => [] });
    const r = await ask({ question: "Is creatine safe?", language: "en" }, d);
    expect(r.status).toBe("no_evidence");
    expect(d.provider!.complete).not.toHaveBeenCalled();
  });

  it("refuses to guess when the approved sources don't cover the question", async () => {
    const r = await ask({ question: "Is creatine safe?", language: "en" }, deps("INSUFFICIENT_EVIDENCE"));
    expect(r.status).toBe("no_evidence");
  });

  it("uses the coach-approved fixed reply for pain questions", async () => {
    const r = await ask({ question: "Coach, hii squat inaniumiza goti, nifanye aje?", language: "sw" }, deps("x"));
    expect(r.status).toBe("safety_response");
    expect(r.text).toMatch(/maumivu/);
  });

  it("returns a cited draft and its cost", async () => {
    const r = await ask({ question: "How many minutes of aerobic activity each week?", language: "en" }, deps("Aim for 150–300 minutes a week [C1]."));
    expect(r.status).toBe("draft");
    expect(r.citations[0].id).toBe("c1");
    expect(r.usage.costKes).toBeCloseTo(((1000 * 1 + 200 * 5) / 1e6) * 130, 2);
  });

  it("holds back drafts that break a safety rule or cite nothing", async () => {
    expect((await ask({ question: "How many minutes of aerobic activity each week?", language: "en" }, deps("I guarantee results [C1]."))).status).toBe("blocked_output");
    expect((await ask({ question: "How many minutes of aerobic activity each week?", language: "en" }, deps("Do 150 minutes."))).status).toBe("blocked_output");
  });

  it("stops at the monthly budget", async () => {
    const d = deps("x", { monthSpendKes: async () => 2000 });
    const r = await ask({ question: "How many minutes of aerobic activity each week?", language: "en" }, d);
    expect(r.status).toBe("budget_reached");
    expect(d.provider!.complete).not.toHaveBeenCalled();
  });
});

describe("cut-off answers", () => {
  it("holds back an answer the model did not finish", async () => {
    const d = deps("x");
    d.provider = { name: "fake", complete: async () => ({ text: "Aim for 150 minutes [C1] and", model: "f", inputTokens: 1, outputTokens: 1, stopReason: "max_tokens" }) };
    const r = await ask({ question: "How many minutes of aerobic activity each week?", language: "en" }, d);
    expect(r.status).toBe("blocked_output");
    expect(r.heldText).toMatch(/150/);
  });
});

describe("citedCards", () => {
  it("reads every citation style and ignores numbers outside the library", () => {
    expect([...citedCards("a [C3] b [C3][C7] c [C2, C9] d [C40]", 10)].sort((x, y) => x - y)).toEqual([2, 3, 7, 9]);
    expect([...citedCards("see [C4–C6]", 10)]).toEqual([4, 5, 6]);
    expect(citedCards("WHO says S02 and [S1]", 10).size).toBe(0);
  });
});
