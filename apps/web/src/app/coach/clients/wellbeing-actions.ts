"use server";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { getReadiness } from "@/lib/clients";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string } | undefined;
const text = (v: FormDataEntryValue | null, max = 500) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};
const scale = (v: FormDataEntryValue | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null;
};

export async function addCheckIn(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  if (!clientId) return { error: "Missing client." };
  const r = await getReadiness(clientId);
  if (!r.consentComplete) return { error: "Record the client's consent first." };
  const day = text(form.get("checked_on"), 10);
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { error: "Enter the date." };
  const sleepRaw = text(form.get("sleep_hours"), 5);
  const sleepHours = sleepRaw === null ? null : Number(sleepRaw.replace(",", "."));
  if (sleepHours !== null && (!Number.isFinite(sleepHours) || sleepHours < 0 || sleepHours > 24)) return { error: "Sleep must be between 0 and 24 hours." };
  const values = {
    sleep_quality: scale(form.get("sleep_quality")),
    energy: scale(form.get("energy")),
    stress: scale(form.get("stress")),
    soreness: scale(form.get("soreness")),
    mood: scale(form.get("mood")),
    recovery: scale(form.get("recovery")),
  };
  if (sleepHours === null && Object.values(values).every((v) => v === null)) return { error: "Fill in at least one item." };
  const supabase = await createClient();
  const { error } = await supabase.from("wellbeing_checkins").insert({
    client_id: clientId,
    checked_at: new Date(`${day}T08:00:00+03:00`).toISOString(),
    sleep_hours: sleepHours,
    ...values,
    notes: text(form.get("notes"), 1000),
  });
  if (error) return { error: "The check-in could not be saved." };
  redirect(`/coach/clients/${clientId}/wellbeing`);
}

const HABITS = ["meals_per_day", "protein_servings_per_day", "vegetable_servings_per_day", "fruit_servings_per_day", "water_glasses_per_day", "meals_out_per_week", "sugary_drinks_per_day"];

export async function saveNutrition(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  if (!clientId) return { error: "Missing client." };
  const supabase = await createClient();
  const level = Number(form.get("disclosure_level"));
  if (![0, 1, 2].includes(level)) return { error: "Choose what the client wants to share." };
  if (level > 0) {
    const { count } = await supabase
      .from("consent_records")
      .select("id", { count: "exact", head: true })
      .eq("client_id", clientId)
      .eq("purpose", "nutrition")
      .is("withdrawn_at", null);
    if (!count) return { error: "The client hasn't agreed to share food information. Record the optional 'Food preferences and habits' consent first." };
  }
  const habits: Record<string, number> = {};
  if (level === 2) {
    for (const h of HABITS) {
      const raw = text(form.get(h), 4);
      if (raw === null) continue;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0 || n > 50) return { error: "Habit answers should be small numbers (e.g. 3 meals a day)." };
      habits[h] = n;
    }
  }
  const keep = level >= 1;
  const { error } = await supabase.from("nutrition_profiles").upsert(
    {
      client_id: clientId,
      disclosure_level: level,
      likes: keep ? text(form.get("likes"), 1000) : null,
      dislikes: keep ? text(form.get("dislikes"), 1000) : null,
      cultural_religious_notes: keep ? text(form.get("cultural_religious_notes"), 500) : null,
      budget_notes: keep ? text(form.get("budget_notes"), 500) : null,
      cooking_access: keep ? text(form.get("cooking_access"), 500) : null,
      meal_timing: keep ? text(form.get("meal_timing"), 500) : null,
      allergies_intolerances: keep ? text(form.get("allergies_intolerances"), 500) : null,
      habits: level === 2 ? habits : {},
      is_paused: form.get("is_paused") === "on",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "client_id" },
  );
  if (error) return { error: "Nutrition information could not be saved." };
  redirect(`/coach/clients/${clientId}`);
}
