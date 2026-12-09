import { describe, expect, it } from "vitest";
import { sessionInsights } from "./session-insights";

const d = (s: string) => new Date(`${s}T10:00:00+03:00`);
const set = (exerciseId: string, reps: number, loadKg: number, status = "completed") => ({ exerciseId, reps, loadKg, status });
const name = (id: string) => ({ bench: "Bench Press", curl: "Bicep Curl" })[id] ?? id;

describe("sessionInsights", () => {
  const earlier = [
    { id: "a", at: d("2026-11-20"), dayLabel: "Chest", sessionRpe: 7, durationMin: 60, sets: [set("bench", 8, 60), set("bench", 8, 60)] },
    { id: "b", at: d("2026-11-27"), dayLabel: "Chest", sessionRpe: 7, durationMin: 60, sets: [set("bench", 8, 62.5)] },
    { id: "c", at: d("2026-12-02"), dayLabel: "Chest", sessionRpe: 7, durationMin: 60, sets: [set("bench", 8, 62.5)] },
  ];
  const today = { id: "t", at: d("2026-12-09"), dayLabel: "Chest", sessionRpe: 8, durationMin: 70, sets: [set("bench", 8, 65), set("bench", 8, 65), set("curl", 10, 12, "skipped")] };
  const out = sessionInsights(today, earlier, name);

  it("reports completion and skipped exercises", () => {
    expect(out[0].title).toBe("2 of 3 sets done (67%)");
    expect(out[0].detail).toContain("Bicep Curl");
  });
  it("flags a new estimated 1RM", () => {
    const best = out.find((i) => i.title === "New best: Bench Press");
    expect(best?.detail).toContain("82.3 kg");
    expect(best?.detail).toContain("79.2 kg");
  });
  it("compares the top set with last time", () => {
    expect(out.find((i) => i.title === "Bench Press: +2.5 kg")).toBeTruthy();
  });
  it("compares load with previous weeks", () => {
    expect(out.find((i) => i.title.startsWith("Training load this week: 560"))).toBeTruthy();
  });
  it("asks for RPE when missing", () => {
    const o = sessionInsights({ ...today, sessionRpe: null }, earlier, name);
    expect(o.some((i) => i.title === "Add session RPE to track load")).toBe(true);
  });
});
