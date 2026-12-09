import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sessionSummary, type SetStatus } from "@/lib/sessions";
import { StatusBadge } from "@/components/StatusBadge";
import { card, primaryButton } from "@/components/ui";
import { beginScheduledSession, skipSession } from "@/app/coach/clients/session-actions";
import { PHASES, groupByPhase } from "@/lib/phases";
import { SessionLogger } from "./SessionLogger";
import { sessionInsights, type InsightSession } from "@/lib/session-insights";

export default async function SessionPage({ params, searchParams }: { params: Promise<{ id: string; sid: string }>; searchParams: Promise<{ blocked?: string }> }) {
  const { id, sid } = await params;
  const { blocked } = await searchParams;
  const supabase = await createClient();
  // Sessions end by themselves 2 hours after they start.
  await supabase.rpc("end_overdue_sessions");
  const [{ data: client }, { data: session }, { data: sets }, { data: exercises }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("sessions").select("*").eq("id", sid).eq("client_id", id).maybeSingle(),
    supabase.from("set_logs").select("*").eq("session_id", sid).order("created_at").order("set_number"),
    supabase.from("exercises").select("id, code, name_en, name_sw, body_part, muscles, target, cues_en, safety_notes").order("code"),
  ]);
  if (!client || !session) notFound();
  const exName = new Map((exercises ?? []).map((e) => [e.id, e.name_en]));

  if (session.completed_at) {
    // Insights: compare with the client's other finished sessions from the last 12 weeks.
    const since = new Date(new Date(session.started_at ?? session.completed_at).getTime() - 84 * 86_400_000).toISOString();
    const { data: past } = await supabase
      .from("sessions")
      .select("id, day_label, started_at, session_rpe, duration_min, set_logs(exercise_id, status, reps, load_kg)")
      .eq("client_id", id)
      .neq("id", session.id)
      .not("completed_at", "is", null)
      .not("started_at", "is", null)
      .lt("started_at", session.started_at ?? session.completed_at)
      .gte("started_at", since);
    type Row = { exercise_id: string; status: string; reps: number | null; load_kg: number | string | null };
    const toInsight = (x: { id: string; day_label: string | null; started_at: string; session_rpe: number | string | null; duration_min: number | null }, rows: Row[]): InsightSession => ({
      id: x.id,
      at: new Date(x.started_at),
      dayLabel: x.day_label,
      sessionRpe: x.session_rpe === null ? null : Number(x.session_rpe),
      durationMin: x.duration_min,
      sets: rows.map((r) => ({ exerciseId: r.exercise_id, status: r.status, reps: r.reps, loadKg: r.load_kg === null ? null : Number(r.load_kg) })),
    });
    const insights = sessionInsights(
      toInsight({ ...session, started_at: session.started_at ?? session.completed_at }, (sets ?? []) as Row[]),
      (past ?? []).map((x) => toInsight(x, (x.set_logs as Row[] | null) ?? [])),
      (exId) => exName.get(exId) ?? "Exercise",
    );
    const TONE_STYLE = { good: "border-emerald-600 bg-emerald-50", info: "border-zinc-300 bg-white", watch: "border-amber-500 bg-amber-50" } as const;
    const insightBlock = (
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="display text-2xl text-zinc-950">How it went</h2>
          <Link href={`/coach/clients/${id}/progress`} className="text-sm font-semibold text-orange-800 underline">See all progress →</Link>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {insights.map((i, n) => (
            <li key={n} className={`rounded-xl border-2 p-3 ${TONE_STYLE[i.tone]}`}>
              <p className="text-sm font-bold text-zinc-950">{i.title}</p>
              <p className="mt-0.5 text-sm text-zinc-800">{i.detail}</p>
            </li>
          ))}
        </ul>
      </section>
    );
    const sum = sessionSummary(
      (sets ?? []).map((s) => ({ status: s.status as SetStatus, reps: s.reps, loadKg: s.load_kg === null ? null : Number(s.load_kg) })),
      session.session_rpe === null ? null : Number(session.session_rpe),
      session.duration_min,
    );
    const groups = new Map<string, typeof sets>();
    for (const s of sets ?? []) groups.set(s.exercise_id, [...(groups.get(s.exercise_id) ?? []), s]);
    return (
      <div className="flex flex-col gap-5">
        <Link href={`/coach/clients/${id}/sessions`} className="text-sm text-orange-800 underline">← {client.preferred_name}&apos;s sessions</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="display text-4xl text-zinc-950 lg:text-5xl">{session.day_label ?? "Free session"}</h1>
          <StatusBadge tone={session.status === "completed" ? "green" : session.status === "attempted" ? "red" : session.status === "skipped" ? "grey" : "amber"}>{session.status === "attempted" ? "stopped early" : session.status}</StatusBadge>
        </div>
        <p className="theme-fixed rounded-xl bg-zinc-950 px-4 py-3 text-sm font-semibold text-white">Saved to {client.preferred_name}&apos;s record. Progress charts and reports now include this session.</p>
        {insightBlock}
        <div className={`${card} grid grid-cols-2 gap-3 text-sm sm:grid-cols-4`}>
          <div><p className="text-zinc-600">Sets done</p><p className="text-xl font-bold">{sum.setsDone}/{sum.setsPlanned}</p></div>
          <div><p className="text-zinc-600">Volume load</p><p className="text-xl font-bold">{sum.volumeKg} kg</p></div>
          <div><p className="text-zinc-600">Session RPE</p><p className="text-xl font-bold">{session.session_rpe ?? "—"}</p></div>
          <div><p className="text-zinc-600">Training load (sRPE × min)</p><p className="text-xl font-bold">{sum.srpeLoad ?? "—"}</p></div>
        </div>
        {session.ended_automatically ? <p className="rounded-lg bg-zinc-100 px-3 py-2 text-sm text-zinc-800">Ended by itself 2 hours after it started. Sets that weren&apos;t marked were counted as skipped.</p> : null}
        {session.pain_reported ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">Pain or symptoms were reported in this session.</p> : null}
        {session.skip_reason ? <p className="text-sm text-zinc-800">Reason: {session.skip_reason}</p> : null}
        {[...groups.entries()].map(([exId, list]) => (
          <section key={exId} className={card}>
            <h2 className="font-semibold text-zinc-900">{exName.get(exId) ?? "Exercise"}</h2>
            <ul className="mt-2 text-sm">
              {(list ?? []).map((s) => (
                <li key={s.id} className="flex flex-wrap justify-between gap-2 border-b border-zinc-100 py-1">
                  <span>Set {s.set_number}: {s.reps ?? "—"} reps{s.load_kg !== null ? ` × ${s.load_kg} kg` : ""}{s.rpe ? ` · RPE ${s.rpe}` : ""}{s.substituted_from ? ` (instead of ${exName.get(s.substituted_from)})` : ""}</span>
                  <span className="text-zinc-600">planned {s.planned_reps ?? "—"}{s.planned_load_kg !== null ? ` × ${s.planned_load_kg} kg` : ""} · {s.status}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {session.coach_notes ? <p className="text-sm text-zinc-800"><strong>Coach notes:</strong> {session.coach_notes}</p> : null}
        {session.client_feedback ? <p className="text-sm text-zinc-800"><strong>Client feedback:</strong> {session.client_feedback}</p> : null}
      </div>
    );
  }

  const when = (t: string) => new Date(t).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });
  if (!session.started_at) {
    const byExercise = [...new Map((sets ?? []).map((s) => [`${s.phase}:${s.exercise_id}`, s])).values()];
    const phases = groupByPhase(byExercise);
    return (
      <div className="flex flex-col gap-4">
        <Link href={`/coach/clients/${id}/sessions`} className="text-sm text-orange-800 underline">← {client.preferred_name}&apos;s sessions</Link>
        <h1 className="display text-4xl text-zinc-950 lg:text-5xl">{session.day_label ?? "Session"} — {client.preferred_name}</h1>
        <section className={`${card} flex flex-col gap-3`}>
          <p className="text-sm font-bold uppercase tracking-wide text-orange-800">Scheduled · {when(session.scheduled_at)}</p>
          <p className="text-sm text-zinc-800">When you begin, a 2-hour countdown starts. At 2 hours you are asked whether to stop or add up to 30 minutes.</p>
          {blocked ? <p role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">The client isn&apos;t ready to train: record consent and a valid PAR-Q+ clearance first.</p> : null}
          <form action={beginScheduledSession}>
            <input type="hidden" name="session_id" value={session.id} />
            <button type="submit" className={primaryButton}>Start working out now</button>
          </form>
          <form action={skipSession} className="flex flex-wrap items-center gap-2 border-t border-zinc-200 pt-3 text-sm">
            <input type="hidden" name="session_id" value={session.id} />
            <span className="text-zinc-700">Not happening?</span>
            <button type="submit" className="text-orange-800 underline">Cancel this workout (mark as skipped)</button>
          </form>
        </section>
        {phases.map((g) => (
          <section key={g.phase} className={card}>
            <h2 className="text-xs font-bold uppercase tracking-wide text-orange-700">{PHASES[g.phase].en}</h2>
            <ul className="mt-2 flex flex-col gap-1 text-sm text-zinc-900">
              {g.items.map((s) => {
                const count = (sets ?? []).filter((x) => x.exercise_id === s.exercise_id && x.phase === s.phase).length;
                return <li key={s.id}>{s.superset ? <span className="theme-fixed mr-1.5 rounded bg-orange-600 px-1.5 text-xs font-bold text-zinc-950">{s.superset}</span> : null}{exName.get(s.exercise_id) ?? "Exercise"} <span className="text-zinc-600">· {count} set{count === 1 ? "" : "s"}{s.planned_reps ? ` × ${s.planned_reps}` : ""}{s.planned_load_kg !== null ? ` · ${s.planned_load_kg} kg` : ""}</span></li>;
              })}
            </ul>
          </section>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Link href={`/coach/clients/${id}/sessions`} className="text-sm text-orange-800 underline">← {client.preferred_name}&apos;s sessions</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">{session.day_label ?? "Free session"} — {client.preferred_name}</h1>
      <SessionLogger
        clientId={id}
        startedAt={session.started_at}
        extraMin={session.extra_min ?? 0}
        session={{ id: session.id, readiness: session.readiness, sessionRpe: session.session_rpe === null ? null : Number(session.session_rpe), durationMin: session.duration_min, painReported: session.pain_reported, coachNotes: session.coach_notes, clientFeedback: session.client_feedback }}
        initialSets={(sets ?? []).map((s) => ({
          id: s.id,
          exerciseId: s.exercise_id,
          setNumber: s.set_number,
          plannedReps: s.planned_reps,
          plannedLoadKg: s.planned_load_kg === null ? null : Number(s.planned_load_kg),
          reps: s.reps,
          loadKg: s.load_kg === null ? null : Number(s.load_kg),
          durationS: s.duration_s,
          distanceM: s.distance_m,
          rpe: s.rpe === null ? null : Number(s.rpe),
          status: s.status as SetStatus,
          substitutedFrom: s.substituted_from,
          notes: s.notes,
          phase: s.phase,
          superset: s.superset,
        }))}
        bodyParts={(session.body_parts as string[] | null) ?? []}
        exercises={(exercises ?? []).map((e) => ({ id: e.id, label: `${e.code ?? ""} ${e.name_en}`.trim(), group: e.body_part ?? null, search: [e.name_sw, e.target, ...(e.muscles ?? [])].filter(Boolean).join(" "), cue: e.cues_en, safety: e.safety_notes }))}
      />
    </div>
  );
}
