"use server";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { getReadiness } from "@/lib/clients";
import { createClient } from "@/lib/supabase/server";
import { isPhase } from "@/lib/phases";

export type FormState = { error?: string } | undefined;

const text = (v: FormDataEntryValue | null, max = 500) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};
const int = (v: FormDataEntryValue | null, min: number, max: number) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) return null;
  const n = Number(s);
  return Number.isInteger(n) && n >= min && n <= max ? n : NaN;
};
const dec = (v: FormDataEntryValue | null, min: number, max: number) => {
  const s = typeof v === "string" ? v.trim().replace(",", ".") : "";
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= min && n <= max ? n : NaN;
};
const date = (v: FormDataEntryValue | null) => {
  const s = text(v, 10);
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
};
const ENVS = ["gym", "home", "outdoor"];

export async function createProgramme(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  if (!clientId) return { error: "Missing client." };
  const readiness = await getReadiness(clientId);
  if (!readiness.consentComplete) return { error: "Record the client's consent first." };
  const title = text(form.get("title"), 120);
  if (!title) return { error: "Give the programme a title." };
  const environment = text(form.get("environment"), 10);
  const startsOn = date(form.get("starts_on"));
  const endsOn = date(form.get("ends_on"));
  if (startsOn && endsOn && endsOn < startsOn) return { error: "The end date is before the start date." };

  const supabase = await createClient();
  const id = crypto.randomUUID();
  const { error } = await supabase.from("programmes").insert({
    id,
    client_id: clientId,
    title,
    environment: environment && ENVS.includes(environment) ? environment : null,
    goal_id: text(form.get("goal_id"), 40),
    starts_on: startsOn,
    ends_on: endsOn,
    rationale: text(form.get("rationale"), 2000),
    status: "draft",
    version: 1,
  });
  if (error) return { error: "The programme could not be created." };
  redirect(`/coach/clients/${clientId}/programmes/${id}`);
}

async function loadDraft(programmeId: string) {
  const supabase = await createClient();
  const { data: p } = await supabase.from("programmes").select("id, client_id, status").eq("id", programmeId).maybeSingle();
  return { supabase, p };
}

export async function addProgrammeItem(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const programmeId = text(form.get("programme_id"), 40);
  const { supabase, p } = await loadDraft(programmeId ?? "");
  if (!p) return { error: "Programme not found." };
  if (p.status !== "draft") return { error: "Only draft programmes can be edited. Create a new version instead." };
  const dayLabel = text(form.get("day_label"), 40);
  const exerciseIds = [...new Set(form.getAll("exercise_id").map((v) => text(v, 40)).filter((v): v is string => !!v))].slice(0, 30);
  const phaseRaw = text(form.get("phase"), 20);
  const phase = isPhase(phaseRaw) ? phaseRaw : "main";
  if (!dayLabel) return { error: "Enter the day (e.g. Day A or Monday)." };
  if (exerciseIds.length === 0) return { error: "Tick at least one exercise." };

  const sets = int(form.get("sets"), 1, 20);
  const durationMin = dec(form.get("duration_min"), 0, 300);
  const distanceM = int(form.get("distance_m"), 1, 100000);
  const loadKg = dec(form.get("load_kg"), 0, 500);
  const restS = int(form.get("rest_s"), 0, 900);
  const rpe = dec(form.get("rpe_target"), 1, 10);
  const rir = int(form.get("rir_target"), 0, 10);
  if ([sets, durationMin, distanceM, loadKg, restS, rpe, rir].some((v) => Number.isNaN(v))) {
    return { error: "Check the numbers: sets 1–20, rest 0–900 s, RPE 1–10, RIR 0–10." };
  }
  const reps = text(form.get("reps"), 20);
  if (!reps && durationMin === null && distanceM === null) return { error: "Enter reps, a duration or a distance." };

  const { data: last } = await supabase
    .from("programme_items")
    .select("position")
    .eq("programme_id", p.id)
    .eq("day_label", dayLabel)
    .order("position", { ascending: false })
    .limit(1);
  const start = last?.[0]?.position ?? 0;
  const { error } = await supabase.from("programme_items").insert(
    exerciseIds.map((exerciseId, i) => ({
      programme_id: p.id,
      day_label: dayLabel,
      phase,
      position: start + i + 1,
      exercise_id: exerciseId,
      sets,
      reps,
      duration_s: durationMin === null ? null : Math.round(durationMin * 60),
      distance_m: distanceM,
      load_kg: loadKg,
      tempo: text(form.get("tempo"), 20),
      rest_s: restS,
      rpe_target: rpe,
      rir_target: rir,
      notes: text(form.get("notes"), 300),
    })),
  );
  if (error) return { error: exerciseIds.length > 1 ? "The exercises could not be added." : "The exercise could not be added." };
  redirect(`/coach/clients/${p.client_id}/programmes/${p.id}?day=${encodeURIComponent(dayLabel)}&phase=${phase}`);
}

export interface DayItemInput {
  exerciseId: string;
  phase: string;
  superset: string | null;
  sets: number | null;
  reps: string | null;
  durationMin: number | null;
  distanceM: number | null;
  loadKg: number | null;
  restS: number | null;
}

const okNum = (v: number | null, lo: number, hi: number, whole = false) => v === null || (Number.isFinite(v) && v >= lo && v <= hi && (!whole || Number.isInteger(v)));

/** Saves a whole day built step by step (stretch, warm-up, main with supersets, cool-down, stretch). */
export async function saveDay(input: { programmeId: string; dayLabel: string; items: DayItemInput[] }): Promise<FormState> {
  await requireCoach();
  const { supabase, p } = await loadDraft(input.programmeId);
  if (!p) return { error: "Programme not found." };
  if (p.status !== "draft") return { error: "Only draft programmes can be edited. Create a new version instead." };
  const dayLabel = input.dayLabel.trim().slice(0, 40);
  if (!dayLabel) return { error: "Name the day first." };
  const items = input.items.slice(0, 60);
  if (items.length === 0) return { error: "Tick at least one exercise." };
  for (const it of items) {
    if (!isPhase(it.phase)) return { error: "Unknown part of the day." };
    if (it.superset !== null && !/^[A-E]$/.test(it.superset)) return { error: "Supersets use the letters A to E." };
    if (!okNum(it.sets, 1, 20, true) || !okNum(it.durationMin, 0, 300) || !okNum(it.distanceM, 1, 100000, true) || !okNum(it.loadKg, 0, 500) || !okNum(it.restS, 0, 900, true)) {
      return { error: "Check the numbers: sets 1–20, minutes up to 300, rest 0–900 s, load up to 500 kg." };
    }
  }
  const { data: last } = await supabase
    .from("programme_items")
    .select("position")
    .eq("programme_id", p.id)
    .eq("day_label", dayLabel)
    .order("position", { ascending: false })
    .limit(1);
  const start = last?.[0]?.position ?? 0;
  const { error } = await supabase.from("programme_items").insert(
    items.map((it, i) => ({
      programme_id: p.id,
      day_label: dayLabel,
      phase: it.phase,
      superset: it.superset,
      position: start + i + 1,
      exercise_id: it.exerciseId,
      sets: it.sets,
      reps: it.reps?.slice(0, 20) ?? null,
      duration_s: it.durationMin === null ? null : Math.round(it.durationMin * 60),
      distance_m: it.distanceM,
      load_kg: it.loadKg,
      rest_s: it.restS,
    })),
  );
  if (error) return { error: "The day could not be saved." };
  redirect(`/coach/clients/${p.client_id}/programmes/${p.id}?day=${encodeURIComponent(dayLabel)}`);
}

export async function removeProgrammeItem(form: FormData) {
  await requireCoach();
  const itemId = text(form.get("item_id"), 40);
  const { supabase, p } = await loadDraft(text(form.get("programme_id"), 40) ?? "");
  if (!p || p.status !== "draft" || !itemId) return;
  await supabase.from("programme_items").delete().eq("id", itemId).eq("programme_id", p.id);
  redirect(`/coach/clients/${p.client_id}/programmes/${p.id}`);
}

export async function activateProgramme(_prev: FormState, form: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const { supabase, p } = await loadDraft(text(form.get("programme_id"), 40) ?? "");
  if (!p) return { error: "Programme not found." };
  if (p.status !== "draft") return { error: "Only a draft can be activated." };
  const readiness = await getReadiness(p.client_id);
  if (!readiness.readyToTrain) {
    return { error: "The client isn't ready to train: record the required consents and a valid PAR-Q+ clearance first." };
  }
  const { count } = await supabase.from("programme_items").select("id", { count: "exact", head: true }).eq("programme_id", p.id);
  if (!count) return { error: "Add at least one exercise before activating." };

  await supabase.from("programmes").update({ status: "archived" }).eq("client_id", p.client_id).eq("status", "active");
  const { error } = await supabase
    .from("programmes")
    .update({ status: "active", approved_by: coach.userId, approved_at: new Date().toISOString() })
    .eq("id", p.id);
  if (error) return { error: "The programme could not be activated." };
  redirect(`/coach/clients/${p.client_id}/programmes/${p.id}`);
}

export async function createNewVersion(form: FormData) {
  await requireCoach();
  const supabase = await createClient();
  const sourceId = text(form.get("programme_id"), 40);
  const { data: src } = await supabase.from("programmes").select("*").eq("id", sourceId ?? "").maybeSingle();
  if (!src) return;
  const { data: items } = await supabase.from("programme_items").select("*").eq("programme_id", src.id);
  const id = crypto.randomUUID();
  const { error } = await supabase.from("programmes").insert({
    id,
    client_id: src.client_id,
    title: src.title,
    environment: src.environment,
    goal_id: src.goal_id,
    starts_on: null,
    ends_on: src.ends_on,
    rationale: src.rationale,
    status: "draft",
    version: src.version + 1,
    previous_version_id: src.id,
    ai_drafted: false,
  });
  if (error) return;
  if (items?.length) {
    await supabase.from("programme_items").insert(
      items.map(({ id: _old, programme_id: _p, ...rest }) => {
        void _old;
        void _p;
        return { ...rest, programme_id: id };
      }),
    );
  }
  redirect(`/coach/clients/${src.client_id}/programmes/${id}`);
}

export async function archiveProgramme(form: FormData) {
  await requireCoach();
  const supabase = await createClient();
  const id = text(form.get("programme_id"), 40);
  const { data: p } = await supabase.from("programmes").select("id, client_id").eq("id", id ?? "").maybeSingle();
  if (!p) return;
  await supabase.from("programmes").update({ status: "archived" }).eq("id", p.id);
  redirect(`/coach/clients/${p.client_id}/programmes`);
}
