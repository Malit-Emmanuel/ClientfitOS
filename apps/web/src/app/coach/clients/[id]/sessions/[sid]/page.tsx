import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sessionSummary, type SetStatus } from "@/lib/sessions";
import { StatusBadge } from "@/components/StatusBadge";
import { card } from "@/components/ui";
import { SessionLogger } from "./SessionLogger";

export default async function SessionPage({ params }: { params: Promise<{ id: string; sid: string }> }) {
  const { id, sid } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: session }, { data: sets }, { data: exercises }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("sessions").select("*").eq("id", sid).eq("client_id", id).maybeSingle(),
    supabase.from("set_logs").select("*").eq("session_id", sid).order("created_at").order("set_number"),
    supabase.from("exercises").select("id, code, name_en, name_sw, body_part, muscles, target, cues_en, safety_notes").order("code"),
  ]);
  if (!client || !session) notFound();
  const exName = new Map((exercises ?? []).map((e) => [e.id, e.name_en]));

  if (session.completed_at) {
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
        <div className={`${card} grid grid-cols-2 gap-3 text-sm sm:grid-cols-4`}>
          <div><p className="text-zinc-600">Sets done</p><p className="text-xl font-bold">{sum.setsDone}/{sum.setsPlanned}</p></div>
          <div><p className="text-zinc-600">Volume load</p><p className="text-xl font-bold">{sum.volumeKg} kg</p></div>
          <div><p className="text-zinc-600">Session RPE</p><p className="text-xl font-bold">{session.session_rpe ?? "—"}</p></div>
          <div><p className="text-zinc-600">Training load (sRPE × min)</p><p className="text-xl font-bold">{sum.srpeLoad ?? "—"}</p></div>
        </div>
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

  return (
    <div className="flex flex-col gap-4">
      <Link href={`/coach/clients/${id}/sessions`} className="text-sm text-orange-800 underline">← {client.preferred_name}&apos;s sessions</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">{session.day_label ?? "Free session"} — {client.preferred_name}</h1>
      <SessionLogger
        clientId={id}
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
