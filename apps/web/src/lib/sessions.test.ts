import { describe, expect, it } from "vitest";
import { sessionOutcome, sessionSummary } from "./sessions";

const s = (status: "planned" | "completed" | "modified" | "skipped", reps: number | null = 10, loadKg: number | null = 20) => ({ status, reps, loadKg });

describe("sessionOutcome", () => {
  it("completed when every set is completed", () => expect(sessionOutcome([s("completed"), s("completed")])).toBe("completed"));
  it("modified when some sets changed or were skipped", () => {
    expect(sessionOutcome([s("completed"), s("skipped")])).toBe("modified");
    expect(sessionOutcome([s("modified"), s("completed")])).toBe("modified");
  });
  it("skipped when everything was skipped", () => expect(sessionOutcome([s("skipped"), s("skipped")])).toBe("skipped"));
  it("attempted when nothing was done", () => expect(sessionOutcome([s("planned"), s("skipped")])).toBe("attempted"));
});

describe("sessionSummary", () => {
  it("counts sets, volume and session-RPE load", () => {
    const r = sessionSummary([s("completed", 10, 20), s("modified", 8, 20), s("skipped")], 7, 45);
    expect(r).toEqual({ setsDone: 2, setsPlanned: 3, volumeKg: 360, srpeLoad: 315 });
  });
});
