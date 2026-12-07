import { addDays, toLocal, weekStart } from "./calendar";

export interface WeekBucket {
  week: string; // Monday YYYY-MM-DD (Nairobi)
  sessions: number; // completed or modified
  missed: number; // skipped, stopped early or didn't attend
  volumeKg: number;
  srpeLoad: number;
}

export interface SessionPoint {
  at: Date;
  status: string;
  volumeKg: number;
  srpeLoad: number | null;
}

/** Last `weeks` weeks ending with the week containing `now`, oldest first, gaps filled with zeros. */
export function weeklyBuckets(sessions: SessionPoint[], weeks: number, now: Date = new Date(), noShows: Date[] = []): WeekBucket[] {
  const last = weekStart(toLocal(now).date);
  const starts = Array.from({ length: weeks }, (_, i) => addDays(last, (i - weeks + 1) * 7));
  const map = new Map(starts.map((w) => [w, { week: w, sessions: 0, missed: 0, volumeKg: 0, srpeLoad: 0 }]));
  for (const s of sessions) {
    const b = map.get(weekStart(toLocal(s.at).date));
    if (!b) continue;
    if (s.status === "completed" || s.status === "modified") {
      b.sessions += 1;
      b.volumeKg += s.volumeKg;
      b.srpeLoad += s.srpeLoad ?? 0;
    } else if (s.status === "skipped" || s.status === "attempted") {
      b.missed += 1;
    }
  }
  for (const d of noShows) {
    const b = map.get(weekStart(toLocal(d).date));
    if (b) b.missed += 1;
  }
  return [...map.values()].map((b) => ({ ...b, volumeKg: Math.round(b.volumeKg), srpeLoad: Math.round(b.srpeLoad) }));
}

/** Percentage of the way from baseline to target (can be <0 or >100). Null if not computable. */
export function goalProgress(baseline: number | null, target: number | null, current: number | null): number | null {
  if (baseline === null || target === null || current === null || baseline === target) return null;
  return Math.round(((current - baseline) / (target - baseline)) * 100);
}
