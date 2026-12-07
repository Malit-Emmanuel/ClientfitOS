import { describe, expect, it } from "vitest";
import { goalProgress, weeklyBuckets } from "./progress";

describe("weeklyBuckets", () => {
  const now = new Date("2026-12-09T09:00:00Z"); // Wednesday
  it("returns the requested weeks oldest first, filling gaps", () => {
    const b = weeklyBuckets([], 3, now);
    expect(b.map((x) => x.week)).toEqual(["2026-11-23", "2026-11-30", "2026-12-07"]);
    expect(b[0]).toMatchObject({ sessions: 0, missed: 0, volumeKg: 0, srpeLoad: 0 });
  });
  it("adds done sessions and counts missed ones", () => {
    const b = weeklyBuckets(
      [
        { at: new Date("2026-12-07T04:00:00Z"), status: "completed", volumeKg: 1000, srpeLoad: 300 },
        { at: new Date("2026-12-08T04:00:00Z"), status: "modified", volumeKg: 500.4, srpeLoad: 200 },
        { at: new Date("2026-12-01T04:00:00Z"), status: "skipped", volumeKg: 0, srpeLoad: null },
      ],
      2,
      now,
      [new Date("2026-12-02T04:00:00Z")],
    );
    expect(b).toEqual([
      { week: "2026-11-30", sessions: 0, missed: 2, volumeKg: 0, srpeLoad: 0 },
      { week: "2026-12-07", sessions: 2, missed: 0, volumeKg: 1500, srpeLoad: 500 },
    ]);
  });
});

describe("goalProgress", () => {
  it("works for goals going up or down", () => {
    expect(goalProgress(60, 100, 80)).toBe(50);
    expect(goalProgress(95, 85, 90)).toBe(50);
    expect(goalProgress(95, 85, null)).toBeNull();
  });
});
