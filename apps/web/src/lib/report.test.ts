import { describe, expect, it } from "vitest";
import { monthBounds, periodChange } from "./report";

describe("monthBounds", () => {
  it("handles normal months and December", () => {
    expect(monthBounds("2026-11")).toEqual({ start: "2026-11-01", end: "2026-12-01" });
    expect(monthBounds("2026-12")).toEqual({ start: "2026-12-01", end: "2027-01-01" });
  });
});

describe("periodChange", () => {
  const r = (d: string, v: number) => ({ at: new Date(d), value: v });
  const start = new Date("2026-11-01");
  const end = new Date("2026-12-01");
  it("compares last-before-start, end of period and first reading", () => {
    const c = periodChange([r("2026-09-01", 92), r("2026-10-20", 90), r("2026-11-10", 89.2), r("2026-11-28", 88.5), r("2026-12-03", 88)], start, end);
    expect(c.changeInPeriod).toBe(-1.5);
    expect(c.changeSinceFirst).toBe(-3.5);
    expect(c.readingsInPeriod).toBe(2);
  });
  it("uses the first in-period reading when nothing came before", () => {
    const c = periodChange([r("2026-11-05", 80), r("2026-11-25", 81)], start, end);
    expect(c.changeInPeriod).toBe(1);
    expect(c.changeSinceFirst).toBe(1);
  });
  it("returns no change with a single reading", () => {
    const c = periodChange([r("2026-11-05", 80)], start, end);
    expect(c.changeInPeriod).toBeNull();
    expect(c.changeSinceFirst).toBeNull();
  });
});
