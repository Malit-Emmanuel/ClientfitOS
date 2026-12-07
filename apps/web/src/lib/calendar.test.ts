import { describe, expect, it } from "vitest";
import { addDays, fromLocal, overlaps, toLocal, weekStart, weeklyRepeats } from "./calendar";

describe("calendar", () => {
  it("converts Nairobi local time both ways", () => {
    const d = fromLocal("2026-12-07", "06:30");
    expect(d.toISOString()).toBe("2026-12-07T03:30:00.000Z");
    expect(toLocal(d)).toEqual({ date: "2026-12-07", time: "06:30" });
    expect(toLocal(new Date("2026-12-07T22:00:00Z"))).toEqual({ date: "2026-12-08", time: "01:00" });
  });
  it("finds Monday of the week", () => {
    expect(weekStart("2026-12-07")).toBe("2026-12-07"); // Monday
    expect(weekStart("2026-12-13")).toBe("2026-12-07"); // Sunday
    expect(addDays("2026-12-07", 7)).toBe("2026-12-14");
  });
  it("detects overlaps but not touching slots", () => {
    const a = { id: "a", startsAt: fromLocal("2026-12-07", "06:00"), endsAt: fromLocal("2026-12-07", "07:00") };
    expect(overlaps([a], fromLocal("2026-12-07", "06:30"), fromLocal("2026-12-07", "07:30"))).toHaveLength(1);
    expect(overlaps([a], fromLocal("2026-12-07", "07:00"), fromLocal("2026-12-07", "08:00"))).toHaveLength(0);
    expect(overlaps([a], fromLocal("2026-12-07", "06:30"), fromLocal("2026-12-07", "07:30"), "a")).toHaveLength(0);
  });
  it("repeats weekly, capped at 26", () => {
    const r = weeklyRepeats(fromLocal("2026-12-07", "06:00"), 3);
    expect(r.map((d) => toLocal(d).date)).toEqual(["2026-12-07", "2026-12-14", "2026-12-21"]);
    expect(weeklyRepeats(new Date(), 100)).toHaveLength(26);
  });
});
