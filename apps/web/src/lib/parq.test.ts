import { describe, expect, it } from "vitest";
import { parqOutcome, validUntil } from "./parq";

const allNo = { q1: false, q2: false, q3: false, q4: false, q5: false, q6: false, q7: false };

describe("parqOutcome", () => {
  it("clears when all general answers are NO", () => {
    expect(parqOutcome({ general: allNo, followUp: {}, followUpCompleted: false })).toBe("cleared");
  });
  it("is pending when a general answer is missing", () => {
    const { q7: _omit, ...partial } = allNo;
    void _omit;
    expect(parqOutcome({ general: partial, followUp: {}, followUpCompleted: false })).toBe("pending");
  });
  it("is pending when a general YES has no follow-up yet", () => {
    expect(parqOutcome({ general: { ...allNo, q2: true }, followUp: {}, followUpCompleted: false })).toBe("pending");
  });
  it("clears when follow-up is all NO", () => {
    expect(parqOutcome({ general: { ...allNo, q2: true }, followUp: { s1: false, s4: false }, followUpCompleted: true })).toBe("cleared");
  });
  it("refers when any follow-up section is YES", () => {
    expect(parqOutcome({ general: { ...allNo, q2: true }, followUp: { s3: true }, followUpCompleted: true })).toBe("refer");
  });
});

describe("validUntil", () => {
  it("adds 12 months", () => {
    expect(validUntil(new Date("2026-12-05T00:00:00Z"))).toBe("2027-12-05");
  });
});
