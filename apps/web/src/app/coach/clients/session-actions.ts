"use server";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { getReadiness } from "@/lib/clients";
import { sessionOutcome, type SetStatus } from "@/lib/sessions";
import { createClient } from "@/lib/supabase/server";
import { byPhaseThenPosition, isPhase, phaseOf } from "@/lib/phases";
import { BODY_PART_KEYS, type BodyPart } from "@/lib/exercise-groups";
import type { DayItemInput } from "./programme-actions";

export type FormState = { error?: string } | undefined;
const text = (v: FormDataEntryValue | null, max = 500) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};

export async function startSession(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  if (!clientId) return { error: "Missing client." };
  const readiness = await getReadiness(clientId);
  if (!readiness.readyToTrain) return { error: "The client isn't ready to train yet: record consent and a valid PAR-Q+ clearance first." };

  const supabase = await createClient();
  const choice = text(form.get("plan_day"), 200); // "<programmeId>|<day label>" or "free"
  const presence = text(form.get("coach_presence"), 20);
  const environment = text(form.get("environment"), 10);
  let programmeId: string | null = null;
  let dayLabel: string | null = null;
  if (choice && choice !== "free") {
    const [pid, ...rest] = choice.split("|");
    programmeId = pid;
    dayLabel = rest.join("|");
  }
  const id = crypto.randomUUID();
  const { error } = await supabase.from("sessions").insert({
    id,
    client_id: clientId,
    programme_id: programmeId,
    day_label: dayLabel,
    scheduled_at: new Date().toISOString(),
    started_at: new Date().toISOString(),
    status: "planned",
    coach_presence: ["in_person", "remote", "client_led"].includes(presence ?? "") ? presence : "in_person",
    environment: ["gym", "home", "outdoor"].includes(environment ?? "") ? environment : null,
  });
  if (error) return { error: "The session could not be started." };
  const appointmentId = text(form.get("appointment_id"), 40);
  if (appointmentId) {
    await supabase.from("appointments").update({ session_id: id, status: "completed" }).eq("id", appointmentId).eq("client_id", clientId);
  }

  if (programmeId && dayLabel) {
    const { data: items } = await supabase
      .from("programme_items")
      .select("exercise_id, sets, reps, load_kg, phase, superset, position")
      .eq("programme_id", programmeId)
      .eq("day_label", dayLabel)
      .order("position");
    items?.sort(byPhaseThenPosition);
    const rows = (items ?? []).flatMap((it) =>
      Array.from({ length: Math.max(1, it.sets ?? 1) }, (_, i) => ({
        session_id: id,
        exercise_id: it.exercise_id,
        set_number: i + 1,
        planned_reps: it.reps,
        planned_load_kg: it.load_kg,
        phase: phaseOf(it.phase),
        superset: it.superset,
        status: "planned" as const,
      })),
    );
    if (rows.length) await supabase.from("set_logs").insert(rows);
  }
  redirect(`/coach/clients/${clientId}/sessions/${id}`);
}

const okNum = (v: number | null, lo: number, hi: number, whole = false) => v === null || (Number.isFinite(v) && v >= lo && v <= hi && (!whole || Number.isInteger(v)));

/** What the plan says for one exercise: reps, or a distance or time for runs and holds. */
function plannedText(it: DayItemInput): string | null {
  if (it.reps?.trim()) return it.reps.trim().slice(0, 20);
  if (it.distanceM) return it.distanceM >= 1000 ? `${+(it.distanceM / 1000).toFixed(2)} km` : `${it.distanceM} m`;
  if (it.durationMin) return `${it.durationMin} min`;
  return null;
}

/**
 * Starts a session from a workout built on the spot: the body parts ticked for today
 * and the exercises ticked for each part of the day. Only these are logged.
 */
export async function startBuiltSession(input: {
  clientId: string;
  dayLabel: string;
  presence: string;
  environment: string;
  appointmentId?: string;
  bodyParts: BodyPart[];
  items: DayItemInput[];
  /** ISO time to schedule the session for; null or missing starts it now. */
  scheduleAt?: string | null;
}): Promise<FormState> {
  await requireCoach();
  const readiness = await getReadiness(input.clientId);
  if (!readiness.readyToTrain) return { error: "The client isn't ready to train yet: record consent and a valid PAR-Q+ clearance first." };
  const dayLabel = input.dayLabel.trim().slice(0, 40);
  if (!dayLabel) return { error: "Name today's workout first." };
  const bodyParts = [...new Set(input.bodyParts)].filter((b) => (BODY_PART_KEYS as readonly string[]).includes(b));
  if (bodyParts.length === 0) return { error: "Tick at least one body part for today." };
  const items = input.items.slice(0, 60);
  if (items.length === 0) return { error: "Tick at least one exercise." };
  for (const it of items) {
    if (!isPhase(it.phase)) return { error: "Unknown part of the day." };
    if (it.superset !== null && !/^[A-E]$/.test(it.superset)) return { error: "Supersets use the letters A to E." };
    if (!okNum(it.sets, 1, 20, true) || !okNum(it.durationMin, 0, 300) || !okNum(it.distanceM, 1, 100000, true) || !okNum(it.loadKg, 0, 500) || !okNum(it.restS, 0, 900, true)) {
      return { error: "Check the numbers: sets 1–20, minutes up to 300, rest 0–900 s, load up to 500 kg." };
    }
  }

  const supabase = await createClient();
  const { data: found } = await supabase.from("exercises").select("id").in("id", [...new Set(items.map((i) => i.exerciseId))]);
  if ((found ?? []).length !== new Set(items.map((i) => i.exerciseId)).size) return { error: "One of the exercises could not be found. Reload the page and try again." };

  let scheduledAt: string | null = null;
  if (input.scheduleAt) {
    const t = new Date(input.scheduleAt);
    const ahead = t.getTime() - Date.now();
    if (Number.isNaN(t.getTime()) || ahead < -5 * 60_000 || ahead > 90 * 86_400_000) return { error: "Choose a time in the next 90 days." };
    scheduledAt = t.toISOString();
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const { error } = await supabase.from("sessions").insert({
    id,
    client_id: input.clientId,
    programme_id: null,
    day_label: dayLabel,
    body_parts: bodyParts,
    scheduled_at: scheduledAt ?? now,
    started_at: scheduledAt ? null : now,
    status: "planned",
    coach_presence: ["in_person", "remote", "client_led"].includes(input.presence) ? input.presence : "in_person",
    environment: ["gym", "home", "outdoor"].includes(input.environment) ? input.environment : null,
  });
  if (error) return { error: "The session could not be started." };

  const rows = items.flatMap((it) =>
    Array.from({ length: Math.max(1, it.sets ?? 1) }, (_, i) => ({
      session_id: id,
      exercise_id: it.exerciseId,
      set_number: i + 1,
      planned_reps: plannedText(it),
      planned_load_kg: it.loadKg,
      phase: it.phase,
      superset: it.superset,
      status: "planned" as const,
    })),
  );
  const { error: setsError } = await supabase.from("set_logs").insert(rows);
  if (setsError) {
    await supabase.from("sessions").delete().eq("id", id);
    return { error: "Today's exercises could not be saved. Please try again." };
  }
  if (input.appointmentId && !scheduledAt) {
    await supabase.from("appointments").update({ session_id: id, status: "completed" }).eq("id", input.appointmentId).eq("client_id", input.clientId);
  }
  redirect(scheduledAt ? `/coach/clients/${input.clientId}/sessions?scheduled=${id}` : `/coach/clients/${input.clientId}/sessions/${id}`);
}

/** Starts a scheduled session now; the 2-hour limit counts from here. */
export async function beginScheduledSession(form: FormData) {
  await requireCoach();
  const sessionId = text(form.get("session_id"), 40);
  const supabase = await createClient();
  const { data: session } = await supabase.from("sessions").select("id, client_id, started_at, completed_at").eq("id", sessionId ?? "").maybeSingle();
  if (!session) return;
  if (!session.started_at && !session.completed_at) {
    const readiness = await getReadiness(session.client_id);
    if (!readiness.readyToTrain) redirect(`/coach/clients/${session.client_id}/sessions/${session.id}?blocked=1`);
    await supabase.from("sessions").update({ started_at: new Date().toISOString() }).eq("id", session.id).is("started_at", null);
  }
  redirect(`/coach/clients/${session.client_id}/sessions/${session.id}`);
}

/** At the 2-hour mark the coach can add up to 30 minutes, once. */
export async function extendSession(sessionId: string, minutes: number): Promise<{ error?: string; extraMin?: number }> {
  await requireCoach();
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 30) return { error: "Extra time is 5 to 30 minutes." };
  const supabase = await createClient();
  const { data: session } = await supabase.from("sessions").select("id, started_at, completed_at, extra_min").eq("id", sessionId).maybeSingle();
  if (!session?.started_at) return { error: "Session not found." };
  if (session.completed_at) return { error: "This session has already ended." };
  if (session.extra_min > 0) return { error: "Extra time was already added." };
  const elapsedMin = (Date.now() - new Date(session.started_at).getTime()) / 60_000;
  if (elapsedMin < 115 || elapsedMin > 123) return { error: "Extra time can only be added at the 2-hour mark." };
  const { error } = await supabase.from("sessions").update({ extra_min: minutes }).eq("id", session.id).eq("extra_min", 0).is("completed_at", null);
  if (error) return { error: "Extra time could not be added." };
  return { extraMin: minutes };
}

export interface SetInput {
  id?: string;
  exerciseId: string;
  setNumber: number;
  plannedReps: string | null;
  plannedLoadKg: number | null;
  reps: number | null;
  loadKg: number | null;
  durationS: number | null;
  distanceM: number | null;
  rpe: number | null;
  status: SetStatus;
  substitutedFrom: string | null;
  notes: string | null;
  /** Part of the day (warm-up, main workout…). */
  phase?: string;
  /** Superset letter shared with exercises done back to back. */
  superset?: string | null;
}

export interface SessionInput {
  sessionId: string;
  finish: boolean;
  readiness: number | null;
  sessionRpe: number | null;
  durationMin: number | null;
  painReported: boolean;
  coachNotes: string | null;
  clientFeedback: string | null;
  sets: SetInput[];
}

const inRange = (v: number | null, lo: number, hi: number) => v === null || (Number.isFinite(v) && v >= lo && v <= hi);

export async function saveSession(input: SessionInput): Promise<{ error?: string }> {
  await requireCoach();
  const supabase = await createClient();
  await supabase.rpc("end_overdue_sessions");
  const { data: session } = await supabase.from("sessions").select("id, client_id, started_at, completed_at, ended_automatically").eq("id", input.sessionId).maybeSingle();
  if (!session) return { error: "Session not found." };
  if (session.ended_automatically) return { error: "This session ended by itself when its time ran out. Reload the page to see it." };
  if (session.completed_at) return { error: "This session is already finished." };
  if (!session.started_at) return { error: "Start the session first." };
  if (!inRange(input.readiness, 1, 5) || !inRange(input.sessionRpe, 1, 10) || !inRange(input.durationMin, 1, 600)) {
    return { error: "Check readiness (1–5), session RPE (1–10) and duration (minutes)." };
  }
  for (const s of input.sets) {
    if (!inRange(s.reps, 0, 500) || !inRange(s.loadKg, 0, 500) || !inRange(s.rpe, 1, 10) || !inRange(s.durationS, 0, 36000) || !inRange(s.distanceM, 0, 100000)) {
      return { error: "Check the set numbers: reps 0–500, load 0–500 kg, RPE 1–10." };
    }
    if (!["planned", "completed", "modified", "skipped"].includes(s.status)) return { error: "Unknown set status." };
  }
  if (input.finish && input.sets.some((s) => s.status === "planned")) {
    return { error: "Mark every set as done, changed or skipped before finishing." };
  }

  const { data: existing } = await supabase.from("set_logs").select("id").eq("session_id", session.id);
  const keep = new Set(input.sets.filter((s) => s.id).map((s) => s.id));
  const removed = (existing ?? []).map((r) => r.id).filter((id) => !keep.has(id));
  if (removed.length) await supabase.from("set_logs").delete().in("id", removed);

  const rows = input.sets.map((s) => ({
    ...(s.id ? { id: s.id } : {}),
    session_id: session.id,
    exercise_id: s.exerciseId,
    set_number: s.setNumber,
    planned_reps: s.plannedReps,
    planned_load_kg: s.plannedLoadKg,
    reps: s.reps,
    load_kg: s.loadKg,
    duration_s: s.durationS,
    distance_m: s.distanceM,
    rpe: s.rpe,
    status: s.status,
    substituted_from: s.substitutedFrom,
    notes: s.notes?.slice(0, 300) ?? null,
    phase: phaseOf(s.phase),
    superset: s.superset && /^[A-Z]$/.test(s.superset) ? s.superset : null,
  }));
  const updates = rows.filter((r) => "id" in r);
  const inserts = rows.filter((r) => !("id" in r));
  if (updates.length) {
    const { error } = await supabase.from("set_logs").upsert(updates);
    if (error) return { error: "Sets could not be saved." };
  }
  if (inserts.length) {
    const { error } = await supabase.from("set_logs").insert(inserts);
    if (error) return { error: "Sets could not be saved." };
  }

  const outcome = sessionOutcome(input.sets.map((s) => ({ status: s.status, reps: s.reps, loadKg: s.loadKg })));
  const { error } = await supabase
    .from("sessions")
    .update({
      readiness: input.readiness,
      session_rpe: input.sessionRpe,
      duration_min: input.durationMin,
      pain_reported: input.painReported,
      coach_notes: input.coachNotes?.slice(0, 2000) ?? null,
      client_feedback: input.clientFeedback?.slice(0, 2000) ?? null,
      ...(input.finish ? { status: outcome, completed_at: new Date().toISOString() } : {}),
    })
    .eq("id", session.id);
  if (error) return { error: "The session could not be saved." };
  return {};
}

export async function skipSession(form: FormData) {
  await requireCoach();
  const sessionId = text(form.get("session_id"), 40);
  const supabase = await createClient();
  const { data: session } = await supabase.from("sessions").select("id, client_id").eq("id", sessionId ?? "").maybeSingle();
  if (!session) return;
  await supabase.from("set_logs").update({ status: "skipped" }).eq("session_id", session.id).eq("status", "planned");
  await supabase
    .from("sessions")
    .update({ status: "skipped", completed_at: new Date().toISOString(), skip_reason: text(form.get("skip_reason"), 300) })
    .eq("id", session.id);
  redirect(`/coach/clients/${session.client_id}/sessions`);
}

/** Red-flag symptom: stop the session, record a safety incident, show emergency guidance. */
export async function stopForRedFlag(form: FormData) {
  await requireCoach();
  const sessionId = text(form.get("session_id"), 40);
  const supabase = await createClient();
  const { data: session } = await supabase.from("sessions").select("id, client_id").eq("id", sessionId ?? "").maybeSingle();
  if (!session) return;
  await supabase.from("set_logs").update({ status: "skipped" }).eq("session_id", session.id).eq("status", "planned");
  await supabase
    .from("sessions")
    .update({ status: "attempted", pain_reported: true, completed_at: new Date().toISOString() })
    .eq("id", session.id);
  await supabase.from("safety_incidents").insert({
    client_id: session.client_id,
    session_id: session.id,
    kind: "red_flag_symptom",
    description: text(form.get("what_happened"), 1000) ?? "Session stopped for a red-flag symptom.",
    action_taken: "Session stopped. Emergency guidance shown.",
    referral_made: true,
    status: "open",
  });
  redirect(`/coach/clients/${session.client_id}/sessions/${session.id}/stopped`);
}
