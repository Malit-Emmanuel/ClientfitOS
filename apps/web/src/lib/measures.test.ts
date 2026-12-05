import { describe, expect, it } from "vitest";
import { checkPlausible, convert, formatValue, parseDuration, qualityFlag } from "./measures";

describe("convert", () => {
  it("keeps canonical units", () => {
    expect(convert({ typeCode: "body_mass", canonicalUnit: "kg", value: 80, unit: "kg" })).toMatchObject({ value: 80, unit: "kg", originalUnit: null });
  });
  it("converts lb and inches, keeping the original", () => {
    expect(convert({ typeCode: "body_mass", canonicalUnit: "kg", value: 176, unit: "lb" })).toMatchObject({ value: 79.8, originalValue: 176, originalUnit: "lb" });
    expect(convert({ typeCode: "waist", canonicalUnit: "cm", value: 34, unit: "in" })).toMatchObject({ value: 86.4, originalUnit: "in" });
  });
  it("parses timed tests", () => {
    expect(convert({ typeCode: "run_5k", canonicalUnit: "s", timeText: "27:45" }).value).toBe(1665);
  });
  it("estimates 1RM from load and reps", () => {
    const r = convert({ typeCode: "e1rm_squat", canonicalUnit: "kg", loadKg: 100, reps: 5 });
    expect(r.value).toBe(116.7);
    expect(r.method).toContain("Epley");
  });
  it("refuses mismatched units", () => {
    expect(() => convert({ typeCode: "resting_hr", canonicalUnit: "bpm", value: 60, unit: "kg" })).toThrow();
  });
});

describe("checks", () => {
  it("refuses impossible values", () => {
    expect(checkPlausible("body_mass", 800)).toMatch(/typing error/);
    expect(checkPlausible("body_mass", 80)).toBeNull();
  });
  it("flags unusual short-term changes for verification only", () => {
    const prev = { value: 80, measuredAt: new Date("2026-12-01") };
    expect(qualityFlag("body_mass", 86, prev, new Date("2026-12-05"))).toBe("needs_verification");
    expect(qualityFlag("body_mass", 79, prev, new Date("2026-12-05"))).toBe("ok");
    expect(qualityFlag("body_mass", 86, prev, new Date("2027-03-01"))).toBe("ok");
  });
  it("parses and formats durations", () => {
    expect(parseDuration("1:02:03")).toBe(3723);
    expect(parseDuration("abc")).toBeNull();
    expect(formatValue(1665, "s")).toBe("27:45");
    expect(formatValue(80.04, "kg")).toBe("80 kg");
  });
});
