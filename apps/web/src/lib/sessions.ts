import { volumeLoad, sessionRpeLoad } from "@clientfit/calculators";

export type SetStatus = "planned" | "completed" | "modified" | "skipped";
export type SessionOutcome = "completed" | "modified" | "attempted" | "skipped";

export interface LoggedSet {
  status: SetStatus;
  reps: number | null;
  loadKg: number | null;
}

/** Session outcome from its sets: all done -> completed; some done -> modified; none done -> attempted. */
export function sessionOutcome(sets: LoggedSet[]): SessionOutcome {
  const decided = sets.filter((s) => s.status !== "planned");
  if (sets.length === 0) return "attempted";
  const done = decided.filter((s) => s.status === "completed" || s.status === "modified");
  if (done.length === 0) return decided.length === sets.length && decided.every((s) => s.status === "skipped") ? "skipped" : "attempted";
  const allCompleted = sets.every((s) => s.status === "completed");
  return allCompleted ? "completed" : "modified";
}

export function sessionSummary(sets: LoggedSet[], sessionRpe: number | null, durationMin: number | null) {
  const done = sets.filter((s) => (s.status === "completed" || s.status === "modified") && s.reps && s.loadKg);
  return {
    setsDone: sets.filter((s) => s.status === "completed" || s.status === "modified").length,
    setsPlanned: sets.length,
    volumeKg: volumeLoad(done.map((s) => ({ reps: s.reps ?? 0, loadKg: s.loadKg ?? 0 }))),
    srpeLoad: sessionRpe && durationMin ? sessionRpeLoad(sessionRpe, durationMin) : null,
  };
}
