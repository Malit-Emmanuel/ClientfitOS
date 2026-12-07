"use server";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { EQUIPMENT_OPTIONS } from "@/lib/labels";
import { createClient } from "@/lib/supabase/server";
import { isBodyPart } from "@/lib/exercise-groups";
import { revalidatePath } from "next/cache";

export type FormState = { error?: string } | undefined;

const CATEGORIES = ["warm_up", "lower_body", "upper_push", "upper_pull", "core", "power", "cardio", "carry", "mobility", "balance", "recovery"];
const ENVS = ["gym", "home", "outdoor"];
const text = (v: FormDataEntryValue | null, max = 500) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};
const uuidOrNull = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v.trim() : "";
  return /^[0-9a-f-]{36}$/i.test(s) ? s : null;
};

export async function saveExercise(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const supabase = await createClient();
  const id = uuidOrNull(form.get("id"));
  const nameEn = text(form.get("name_en"), 120);
  const category = text(form.get("category"), 30);
  if (!nameEn) return { error: "Enter the exercise name." };
  if (!category || !CATEGORIES.includes(category)) return { error: "Choose a type." };
  const bodyPart = form.get("body_part");
  if (!isBodyPart(bodyPart)) return { error: "Choose the body part, or Warm-up." };
  const environments = form.getAll("environments").map(String).filter((e) => ENVS.includes(e));
  if (!environments.length) return { error: "Tick at least one place this exercise can be done." };
  const level = Number(form.get("difficulty"));
  const equipment = form.getAll("equipment").map(String).filter((e) => EQUIPMENT_OPTIONS.includes(e));
  const equipmentAny = form.getAll("equipment_any").map(String).filter((e) => EQUIPMENT_OPTIONS.includes(e));

  const row = {
    code: text(form.get("code"), 20),
    name_en: nameEn,
    name_sw: text(form.get("name_sw"), 160),
    category,
    body_part: bodyPart,
    target: text(form.get("target"), 60),
    muscles: (text(form.get("muscles"), 300) ?? "").split(",").map((m) => m.trim()).filter(Boolean),
    difficulty: [1, 2, 3].includes(level) ? level : 1,
    environments,
    equipment,
    equipment_any: equipmentAny,
    equipment_note: text(form.get("equipment_note"), 300),
    cues_en: text(form.get("cues_en"), 1000),
    cues_sw: text(form.get("cues_sw"), 1000),
    safety_notes: text(form.get("safety_notes"), 1000),
    regression_id: uuidOrNull(form.get("regression_id")),
    progression_id: uuidOrNull(form.get("progression_id")),
    is_published: form.get("is_published") === "on",
    updated_at: new Date().toISOString(),
  };

  if (id) {
    if (row.regression_id === id || row.progression_id === id) return { error: "An exercise can't be its own regression or progression." };
    const { error } = await supabase.from("exercises").update(row).eq("id", id);
    if (error) return { error: error.code === "23505" ? "Another exercise already uses that ID." : "The exercise could not be saved." };
  } else {
    const { data: profile } = await supabase.from("profiles").select("organisation_id").maybeSingle();
    const { error } = await supabase.from("exercises").insert({ ...row, organisation_id: profile?.organisation_id });
    if (error) return { error: error.code === "23505" ? "Another exercise already uses that ID." : "The exercise could not be saved." };
  }
  redirect("/coach/exercises");
}

/** One-click publish from the library list, so a draft can be used in programmes. */
export async function setPublished(form: FormData) {
  const coach = await requireCoach();
  const id = uuidOrNull(form.get("id"));
  if (!id) return;
  const supabase = await createClient();
  await supabase
    .from("exercises")
    .update({ is_published: form.get("publish") === "1", reviewed_by: coach.userId, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id);
  revalidatePath("/coach/exercises");
}
