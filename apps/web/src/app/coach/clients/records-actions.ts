"use server";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { getReadiness } from "@/lib/clients";
import { checkPlausible, convert, NEEDS_CLEARANCE, qualityFlag, type Category } from "@/lib/measures";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string } | undefined;

const text = (v: FormDataEntryValue | null, max = 500) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};
const num = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v.trim().replace(",", ".") : "";
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};

const GOAL_TYPES = ["fat_loss", "body_composition", "muscle_gain", "strength", "wellness_mobility", "endurance", "sport_performance"];
const GOAL_STATUSES = ["active", "achieved", "paused", "stopped"];
const EQUIPMENT_ENVIRONMENTS = ["gym", "home", "outdoor"] as const;

async function requireConsent(clientId: string) {
  const r = await getReadiness(clientId);
  if (!r.consentComplete) return "Record the client's consent before adding coaching records.";
  return null;
}

export async function addGoal(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  if (!clientId) return { error: "Missing client." };
  const blocked = await requireConsent(clientId);
  if (blocked) return { error: blocked };
  const goalType = text(form.get("goal_type"), 40);
  if (!goalType || !GOAL_TYPES.includes(goalType)) return { error: "Choose a goal type." };
  const baseline = num(form.get("baseline_value"));
  const target = num(form.get("target_value"));
  if (Number.isNaN(baseline) || Number.isNaN(target)) return { error: "Baseline and target must be numbers." };
  const targetDate = text(form.get("target_date"), 10);
  const isPrimary = form.get("is_primary") === "on";

  const supabase = await createClient();
  if (isPrimary) {
    await supabase.from("goals").update({ is_primary: false }).eq("client_id", clientId).eq("is_primary", true);
  }
  const { error } = await supabase.from("goals").insert({
    client_id: clientId,
    goal_type: goalType,
    description: text(form.get("description"), 500),
    baseline_value: baseline ?? null,
    target_value: target ?? null,
    unit: text(form.get("unit"), 20),
    target_date: targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : null,
    is_primary: isPrimary,
  });
  if (error) return { error: "The goal could not be saved." };
  redirect(`/coach/clients/${clientId}`);
}

export async function setGoalStatus(form: FormData) {
  await requireCoach();
  const goalId = text(form.get("goal_id"), 40);
  const clientId = text(form.get("client_id"), 40);
  const status = text(form.get("status"), 20);
  if (!goalId || !clientId || !status || !GOAL_STATUSES.includes(status)) return;
  const supabase = await createClient();
  await supabase.from("goals").update({ status, updated_at: new Date().toISOString() }).eq("id", goalId);
  redirect(`/coach/clients/${clientId}`);
}

export async function saveEquipment(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  if (!clientId) return { error: "Missing client." };
  const blocked = await requireConsent(clientId);
  if (blocked) return { error: blocked };
  const supabase = await createClient();
  for (const env of EQUIPMENT_ENVIRONMENTS) {
    const trains = form.get(`${env}_trains`) === "on";
    if (!trains) {
      await supabase.from("client_equipment").delete().eq("client_id", clientId).eq("environment", env);
      continue;
    }
    const picked = form.getAll(`${env}_equipment`).map((v) => String(v).slice(0, 60));
    const extra = (text(form.get(`${env}_other`), 300) ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const equipment = [...new Set([...picked, ...extra])].slice(0, 60);
    const { error } = await supabase.from("client_equipment").upsert(
      { client_id: clientId, environment: env, equipment, space_notes: text(form.get(`${env}_notes`), 500) },
      { onConflict: "client_id,environment" },
    );
    if (error) return { error: "Training environments could not be saved." };
  }
  redirect(`/coach/clients/${clientId}`);
}

export async function addMeasurement(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  const typeCode = text(form.get("type_code"), 40);
  const supersedesId = text(form.get("supersedes_id"), 40);
  if (!clientId || !typeCode) return { error: "Choose what you measured." };

  const supabase = await createClient();
  const { data: type } = await supabase.from("measurement_types").select("code, category, canonical_unit").eq("code", typeCode).maybeSingle();
  if (!type) return { error: "Unknown measure." };

  const readiness = await getReadiness(clientId);
  if (!readiness.consentComplete) return { error: "Record the client's consent before adding measurements." };
  if (NEEDS_CLEARANCE.includes(type.category as Category) && !readiness.readyToTrain) {
    return { error: "Physical tests need a valid PAR-Q+ clearance first. Body measurements can still be recorded." };
  }

  const measuredOn = text(form.get("measured_on"), 10);
  if (!measuredOn || !/^\d{4}-\d{2}-\d{2}$/.test(measuredOn)) return { error: "Enter the date of the measurement." };
  const measuredAt = new Date(`${measuredOn}T${text(form.get("measured_time"), 5) ?? "12:00"}:00+03:00`);
  if (Number.isNaN(measuredAt.getTime()) || measuredAt.getTime() > Date.now() + 86_400_000) return { error: "Check the date and time." };

  let converted;
  try {
    converted = convert({
      typeCode,
      canonicalUnit: type.canonical_unit,
      value: num(form.get("value")),
      unit: text(form.get("unit"), 10) ?? type.canonical_unit,
      timeText: text(form.get("time_text"), 12) ?? undefined,
      loadKg: num(form.get("load_kg")),
      reps: num(form.get("reps")),
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Check the value." };
  }
  const implausible = checkPlausible(typeCode, converted.value);
  if (implausible) return { error: implausible };

  const { data: prev } = await supabase
    .from("measurements")
    .select("id, value, measured_at")
    .eq("client_id", clientId)
    .eq("type_code", typeCode)
    .eq("is_current", true)
    .order("measured_at", { ascending: false })
    .limit(1);
  const previous = prev?.[0] && prev[0].id !== supersedesId ? { value: Number(prev[0].value), measuredAt: new Date(prev[0].measured_at) } : null;
  const flag = qualityFlag(typeCode, converted.value, previous, measuredAt);

  const method = [converted.method, text(form.get("method"), 200)].filter(Boolean).join(" · ") || null;
  const { error } = await supabase.from("measurements").insert({
    client_id: clientId,
    type_code: typeCode,
    value: converted.value,
    unit: converted.unit,
    original_value: converted.originalValue,
    original_unit: converted.originalUnit,
    method,
    device: text(form.get("device"), 120),
    protocol: text(form.get("protocol"), 300),
    conditions: text(form.get("conditions"), 300),
    measured_at: measuredAt.toISOString(),
    quality_flag: flag,
    supersedes_id: supersedesId,
  });
  if (error) return { error: "The measurement could not be saved." };
  if (supersedesId) {
    await supabase.from("measurements").update({ is_current: false }).eq("id", supersedesId).eq("client_id", clientId);
  }
  redirect(`/coach/clients/${clientId}/measurements${flag === "needs_verification" ? "?check=1" : ""}`);
}

export async function confirmMeasurement(form: FormData) {
  await requireCoach();
  const id = text(form.get("measurement_id"), 40);
  const clientId = text(form.get("client_id"), 40);
  if (!id || !clientId) return;
  const supabase = await createClient();
  await supabase.from("measurements").update({ quality_flag: "ok" }).eq("id", id).eq("client_id", clientId);
  redirect(`/coach/clients/${clientId}/measurements`);
}

export async function closeIncident(form: FormData) {
  await requireCoach();
  const incidentId = text(form.get("incident_id"), 40);
  const clientId = text(form.get("client_id"), 40);
  const followUp = text(form.get("follow_up"), 1000);
  if (!incidentId || !clientId || !followUp) return;
  const supabase = await createClient();
  await supabase.from("safety_incidents").update({ status: "closed", follow_up: followUp }).eq("id", incidentId).eq("client_id", clientId);
  redirect(`/coach/clients/${clientId}`);
}
