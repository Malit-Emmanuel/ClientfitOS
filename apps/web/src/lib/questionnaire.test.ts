import { describe, expect, it } from "vitest";
import { contentFromFields, digitalOutcome, validateContent } from "./questionnaire";

const fields: Record<string, string> = {
  q1: "G1", q2: "G2", q3: "G3", q4: "G4", q5: "G5", q6: "G6", q7: "G7",
  s1_condition: "C1", s1_questions: "F1a\nF1b\n",
  s2_condition: "C2", s2_questions: "F2a",
  declaration: "D", resultCleared: "OK", resultFollowUp: "FU", resultRefer: "R", conditionsPrompt: "",
};
const c = contentFromFields((n) => fields[n] ?? "");
const allNo = Object.fromEntries(c.general.map((q) => [q.id, false]));

describe("contentFromFields / validateContent", () => {
  it("builds ids and drops empty sections", () => {
    expect(c.sections.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(c.sections[0].questions.map((q) => q.id)).toEqual(["s1a", "s1b"]);
    expect(validateContent(c)).toEqual([]);
  });
  it("reports missing wording", () => {
    const bad = contentFromFields((n) => (n === "q3" ? "" : fields[n] ?? ""));
    expect(validateContent(bad)).toContain("General question 3 is empty.");
  });
});

describe("digitalOutcome", () => {
  it("clears when all general answers are NO", () => {
    expect(digitalOutcome(c, { general: allNo, conditionsPresent: {}, items: {} }).outcome).toBe("cleared");
  });
  it("is pending until every applicable section is answered", () => {
    const r = digitalOutcome(c, { general: { ...allNo, q1: true }, conditionsPresent: { s1: true }, items: { s1a: false } });
    expect(r.outcome).toBe("pending");
  });
  it("clears when present conditions have only NO follow-ups", () => {
    const r = digitalOutcome(c, { general: { ...allNo, q1: true }, conditionsPresent: { s1: true, s2: false }, items: { s1a: false, s1b: false } });
    expect(r.outcome).toBe("cleared");
  });
  it("refers on any YES follow-up", () => {
    const r = digitalOutcome(c, { general: { ...allNo, q1: true }, conditionsPresent: { s1: true, s2: false }, items: { s1a: false, s1b: true } });
    expect(r).toMatchObject({ outcome: "refer", followUp: { s1: true, s2: false } });
  });
});
