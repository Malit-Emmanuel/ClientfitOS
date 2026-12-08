import Link from "next/link";
import { notFound } from "next/navigation";
import { CALCULATOR_VERSION, checkDataSufficiency, projectRange, sessionRpeLoad, volumeLoad } from "@clientfit/calculators";
import { createClient } from "@/lib/supabase/server";
import { weeklyBuckets } from "@/lib/progress";
import { addDays, fromLocal, toLocal, weekStart } from "@/lib/calendar";
import { LineChart } from "@/components/charts/LineChart";
import { BarChart } from "@/components/charts/BarChart";
import { fmt, shortDate } from "@/components/charts/format";
import { card } from "@/components/ui";

const WEEKS = 12;
const PROJECT_TYPES = new Set(["body_mass", "waist", "hip", "body_fat_pct", "e1rm_squat", "e1rm_bench", "e1rm_deadlift", "pushups_max", "run_5k"]);
const HORIZON_WEEKS = 8;

export default async function ProgressPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const since = fromLocal(addDays(weekStart(toLocal(new Date()).date), -7 * (WEEKS - 1)), "00:00").toISOString();
  const [{ data: client }, { data: types }, { data: measures }, { data: sessions }, { data: noShows }, { data: checkins }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("measurement_types").select("code, name_en, category, canonical_unit"),
    supabase.from("measurements").select("type_code, value, unit, measured_at").eq("client_id", id).eq("is_current", true).order("measured_at"),
    supabase.from("sessions").select("id, status, started_at, session_rpe, duration_min, set_logs(reps, load_kg, status)").eq("client_id", id).gte("started_at", since),
    supabase.from("appointments").select("starts_at").eq("client_id", id).eq("status", "no_show").gte("starts_at", since),
    supabase.from("wellbeing_checkins").select("checked_at, sleep_hours, energy, recovery").eq("client_id", id).gte("checked_at", since).order("checked_at"),
  ]);
  if (!client) notFound();

  // Measurements grouped by type
  const typeMap = new Map((types ?? []).map((t) => [t.code, t]));
  const byType = new Map<string, { at: string; value: number }[]>();
  for (const m of measures ?? []) byType.set(m.type_code, [...(byType.get(m.type_code) ?? []), { at: m.measured_at, value: Number(m.value) }]);

  // Weekly training
  const points = (sessions ?? []).map((s) => {
    const sets = (s.set_logs as { reps: number | null; load_kg: number | null; status: string }[] | null) ?? [];
    const done = sets.filter((x) => (x.status === "completed" || x.status === "modified") && x.reps && x.load_kg);
    return {
      at: new Date(s.started_at),
      status: s.status,
      volumeKg: volumeLoad(done.map((x) => ({ reps: x.reps ?? 0, loadKg: Number(x.load_kg ?? 0) }))),
      srpeLoad: s.session_rpe && s.duration_min ? sessionRpeLoad(Number(s.session_rpe), s.duration_min) : null,
    };
  });
  const weeks = weeklyBuckets(points, WEEKS, new Date(), (noShows ?? []).map((n) => new Date(n.starts_at)));
  const label = (w: string) => shortDate(`${w}T12:00:00+03:00`);
  const doneTotal = weeks.reduce((a, w) => a + w.sessions, 0);
  const missedTotal = weeks.reduce((a, w) => a + w.missed, 0);
  const last4 = weeks.slice(-4);
  const attendance = doneTotal + missedTotal ? Math.round((doneTotal / (doneTotal + missedTotal)) * 100) : null;

  // Weekly wellbeing averages
  const wb = new Map<string, { sleep: number[]; energy: number[]; recovery: number[] }>();
  for (const c of checkins ?? []) {
    const w = weekStart(toLocal(new Date(c.checked_at)).date);
    const b = wb.get(w) ?? { sleep: [], energy: [], recovery: [] };
    if (c.sleep_hours !== null) b.sleep.push(Number(c.sleep_hours));
    if (c.energy !== null) b.energy.push(c.energy);
    if (c.recovery !== null) b.recovery.push(c.recovery);
    wb.set(w, b);
  }
  const mean = (xs: number[]) => Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10;
  const wbSeries = (k: "sleep" | "energy" | "recovery") =>
    [...wb.entries()].filter(([, v]) => v[k].length).sort(([a], [b]) => a.localeCompare(b)).map(([w, v]) => ({ at: `${w}T12:00:00+03:00`, value: mean(v[k]) }));

  return (
    <div className="flex flex-col gap-6">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Progress — {client.preferred_name}</h1>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Sessions (last 4 weeks)", String(last4.reduce((a, w) => a + w.sessions, 0))],
          ["Sessions (12 weeks)", String(doneTotal)],
          ["Attendance (12 weeks)", attendance === null ? "—" : `${attendance}%`],
          ["Measures tracked", String(byType.size)],
        ].map(([k, v]) => (
          <div key={k} className={card}>
            <p className="text-xs text-zinc-600">{k}</p>
            <p className="mt-1 text-2xl font-bold text-zinc-950">{v}</p>
          </div>
        ))}
      </section>

      <section className={`${card} flex flex-col gap-6`}>
        <h2 className="display text-xl text-zinc-950 lg:text-2xl">Training (weekly)</h2>
        <BarChart title="Sessions done per week" unit="" bars={weeks.map((w) => ({ label: label(w.week), value: w.sessions }))} note={missedTotal ? `${missedTotal} sessions were skipped, stopped early or not attended in this period.` : undefined} />
        <BarChart title="Training load per week (session RPE × minutes)" unit="AU" bars={weeks.map((w) => ({ label: label(w.week), value: w.srpeLoad }))} note="Counts only sessions with both a session RPE and a duration." />
        <BarChart title="Volume load per week (reps × kg)" unit="kg" bars={weeks.map((w) => ({ label: label(w.week), value: w.volumeKg }))} note="Weighted sets only; bodyweight and timed work are not included." />
      </section>

      <section className={`${card} flex flex-col gap-6`}>
        <h2 className="display text-xl text-zinc-950 lg:text-2xl">Measurements and tests</h2>
        {byType.size === 0 ? <p className="text-sm text-zinc-700">No measurements yet.</p> : null}
        {[...byType.entries()].map(([code, readings]) => {
          const t = typeMap.get(code);
          const unit = t?.canonical_unit ?? "";
          if (readings.length < 2) {
            return <p key={code} className="text-sm text-zinc-700">{t?.name_en ?? code}: one reading so far ({fmt(readings[0].value, unit)}, {shortDate(readings[0].at)}).</p>;
          }
          const series = readings.map((r) => ({ at: new Date(r.at), value: r.value }));
          const suff = checkDataSufficiency(series);
          const proj = PROJECT_TYPES.has(code) && suff.sufficient ? projectRange(series, HORIZON_WEEKS) : null;
          const lastAt = new Date(readings[readings.length - 1].at);
          const horizonAt = new Date(lastAt.getTime() + HORIZON_WEEKS * 7 * 86_400_000).toISOString();
          return (
            <div key={code} className="flex flex-col gap-2">
              <LineChart
                title={`${t?.name_en ?? code}${code.startsWith("e1rm_") ? " (estimated)" : ""}`}
                unit={unit}
                points={readings}
                projection={proj && proj.status === "ok" ? { at: horizonAt, low: Math.min(proj.conservative!, proj.optimistic!), expected: proj.expected!, high: Math.max(proj.conservative!, proj.optimistic!) } : null}
              />
              {PROJECT_TYPES.has(code) ? (
                proj && proj.status === "ok" ? (
                  <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-zinc-900">
                    <p>
                      <strong>Estimate, not a promise.</strong> If the recent pattern continues, in about {HORIZON_WEEKS} weeks this could be between{" "}
                      <strong>{fmt(Math.min(proj.conservative!, proj.optimistic!), unit)}</strong> and <strong>{fmt(Math.max(proj.conservative!, proj.optimistic!), unit)}</strong>. Confidence: {proj.confidence}.
                    </p>
                    <p className="mt-1 text-xs text-zinc-700">
                      Based on {suff.readings} readings over {Math.round(suff.spanDays)} days. Assumes: {proj.assumptions.join("; ")}. Review with the client before sharing · calculators {CALCULATOR_VERSION}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-zinc-600">No projection yet: {suff.reason?.toLowerCase()} (has {suff.readings} over {Math.round(suff.spanDays)} days).</p>
                )
              ) : null}
            </div>
          );
        })}
      </section>

      <section className={`${card} flex flex-col gap-6`}>
        <h2 className="display text-xl text-zinc-950 lg:text-2xl">Wellbeing (weekly averages)</h2>
        {(checkins ?? []).length === 0 ? <p className="text-sm text-zinc-700">No check-ins in the last {WEEKS} weeks.</p> : null}
        {(["sleep", "energy", "recovery"] as const).map((k) => {
          const s = wbSeries(k);
          return s.length >= 2 ? <LineChart key={k} title={k === "sleep" ? "Sleep (hours)" : k === "energy" ? "Energy (1–5)" : "Recovery (1–5)"} unit={k === "sleep" ? "h" : ""} points={s} /> : null;
        })}
        <p className="text-xs text-zinc-600">Self-reported; signals for a conversation, not a diagnosis.</p>
      </section>
    </div>
  );
}
