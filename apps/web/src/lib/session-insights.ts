import { estimateOneRepMax, sessionRpeLoad, volumeLoad } from "@clientfit/calculators";

/** One logged set, as stored. */
export interface InsightSet {
  exerciseId: string;
  status: string;
  reps: number | null;
  loadKg: number | null;
  distanceM?: number | null;
}

/** A finished session with its sets. */
export interface InsightSession {
  id: string;
  at: Date;
  dayLabel: string | null;
  sessionRpe: number | null;
  durationMin: number | null;
  sets: InsightSet[];
}

export type Tone = "good" | "info" | "watch";
export interface Insight {
  tone: Tone;
  title: string;
  detail: string;
}

const done = (s: InsightSet) => s.status === "completed" || s.status === "modified";
const volume = (sets: InsightSet[]) => volumeLoad(sets.filter((s) => done(s) && s.reps && s.loadKg).map((s) => ({ reps: s.reps!, loadKg: s.loadKg! })));
const srpe = (s: InsightSession) => (s.sessionRpe !== null && s.durationMin ? sessionRpeLoad(s.sessionRpe, s.durationMin) : null);
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

/** Best estimated 1RM per exercise (Epley; only sets of 1–12 reps with a load). */
export function bestE1rm(sets: InsightSet[]): Map<string, number> {
  const best = new Map<string, number>();
  for (const s of sets) {
    if (!done(s) || !s.loadKg || !s.reps || s.reps < 1 || s.reps > 12) continue;
    const e = estimateOneRepMax(s.loadKg, s.reps).estimateKg;
    if (e > (best.get(s.exerciseId) ?? 0)) best.set(s.exerciseId, e);
  }
  return best;
}

/**
 * Plain-language insights for a finished session, compared with the client's earlier sessions.
 * Every number comes from logged sets; nothing is inferred beyond the arithmetic shown.
 */
export function sessionInsights(today: InsightSession, earlier: InsightSession[], nameOf: (id: string) => string, now: Date = today.at): Insight[] {
  const out: Insight[] = [];
  const total = today.sets.length;
  const finished = today.sets.filter(done).length;
  const skipped = today.sets.filter((s) => s.status === "skipped");

  if (total) {
    const pct = Math.round((finished / total) * 100);
    out.push({
      tone: pct >= 90 ? "good" : pct >= 60 ? "info" : "watch",
      title: `${finished} of ${total} sets done (${pct}%)`,
      detail: skipped.length ? `Skipped: ${[...new Set(skipped.map((s) => nameOf(s.exerciseId)))].join(", ")}.` : "Every planned set was done.",
    });
  }

  // New bests: estimated 1RM above everything logged before.
  const before = bestE1rm(earlier.flatMap((s) => s.sets));
  const now1rm = bestE1rm(today.sets);
  for (const [ex, e] of now1rm) {
    const prev = before.get(ex);
    if (prev !== undefined && e > prev) out.push({ tone: "good", title: `New best: ${nameOf(ex)}`, detail: `Estimated 1RM ${e} kg, up from ${prev} kg (Epley estimate from reps and load).` });
    else if (prev === undefined && earlier.length) out.push({ tone: "info", title: `First logged: ${nameOf(ex)}`, detail: `Estimated 1RM ${e} kg. This is the starting point for tracking.` });
  }

  // Heaviest load per exercise compared with the last time it was done.
  const sorted = [...earlier].sort((a, b) => b.at.getTime() - a.at.getTime());
  for (const ex of new Set(today.sets.filter((s) => done(s) && s.loadKg).map((s) => s.exerciseId))) {
    const last = sorted.find((s) => s.sets.some((x) => x.exerciseId === ex && done(x) && x.loadKg));
    if (!last) continue;
    const top = (sets: InsightSet[]) => Math.max(...sets.filter((x) => x.exerciseId === ex && done(x) && x.loadKg).map((x) => x.loadKg!));
    const diff = round(top(today.sets) - top(last.sets));
    if (diff !== 0) {
      const when = last.at.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Nairobi" });
      out.push({ tone: diff > 0 ? "good" : "info", title: `${nameOf(ex)}: ${diff > 0 ? "+" : ""}${diff} kg`, detail: `Top set ${top(today.sets)} kg, compared with ${top(last.sets)} kg on ${when}.` });
    }
  }

  // Volume against the last 4 sessions.
  const vol = volume(today.sets);
  const recent = sorted.slice(0, 4).map((s) => volume(s.sets)).filter((v) => v > 0);
  if (vol > 0 && recent.length) {
    const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const change = Math.round(((vol - avg) / avg) * 100);
    out.push({ tone: "info", title: `Volume ${vol} kg`, detail: `${change >= 0 ? `${change}% above` : `${-change}% below`} the average of the last ${recent.length} session${recent.length === 1 ? "" : "s"} (${round(avg, 0)} kg). Volume = reps × load of the sets done.` });
  }

  // Training load this week against the previous 4 weeks (session RPE × minutes).
  const todayLoad = srpe(today);
  if (todayLoad !== null) {
    const DAY = 86_400_000;
    const inRange = (from: number, to: number) => [today, ...earlier].filter((s) => s.at.getTime() > now.getTime() - from * DAY && s.at.getTime() <= now.getTime() - to * DAY);
    const sum = (list: InsightSession[]) => list.reduce((a, s) => a + (srpe(s) ?? 0), 0);
    const week = sum(inRange(7, 0));
    const priorWeeks = [1, 2, 3, 4].map((w) => sum(inRange(7 * (w + 1), 7 * w)));
    const withData = priorWeeks.filter((x) => x > 0);
    if (withData.length >= 2) {
      const avg = priorWeeks.reduce((a, b) => a + b, 0) / 4;
      const ratio = avg ? round(week / avg, 2) : null;
      if (ratio !== null) {
        out.push({
          tone: ratio > 1.5 ? "watch" : "info",
          title: `Training load this week: ${week}`,
          detail: `${ratio}× the weekly average of the previous 4 weeks (${round(avg, 0)}).${ratio > 1.5 ? " That is a big jump; check recovery before the next hard session." : ""} Load = session RPE × minutes.`,
        });
      }
    } else {
      out.push({ tone: "info", title: `Session load ${todayLoad}`, detail: "Session RPE × minutes. Weekly comparisons start once there are 2 earlier weeks of data." });
    }
  } else {
    out.push({ tone: "info", title: "Add session RPE to track load", detail: "Ask the client how hard the whole session felt (1–10). With the minutes trained, that gives the training load." });
  }

  return out;
}
