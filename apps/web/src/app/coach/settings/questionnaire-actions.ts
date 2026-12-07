"use server";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { contentFromFields, validateContent } from "@/lib/questionnaire";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; problems?: string[]; saved?: boolean } | undefined;
const text = (v: FormDataEntryValue | null, max = 500) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};

async function requireOwner() {
  const coach = await requireCoach();
  if (coach.role !== "owner") redirect("/coach");
  return coach;
}

export async function createQuestionnaireDraft(form: FormData) {
  await requireOwner();
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("organisation_id").maybeSingle();
  const id = crypto.randomUUID();
  await supabase.from("questionnaire_versions").insert({
    id,
    organisation_id: profile?.organisation_id,
    instrument: "PAR-Q+",
    version_label: text(form.get("version_label"), 60) ?? "2025 PAR-Q+",
    source_note: text(form.get("source_note"), 300),
  });
  redirect(`/coach/settings/questionnaires/${id}`);
}

export async function saveQuestionnaireDraft(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOwner();
  const id = text(form.get("id"), 40);
  const supabase = await createClient();
  const get = (n: string) => String(form.get(n) ?? "").slice(0, 4000);
  const content = contentFromFields(get);
  const { error } = await supabase
    .from("questionnaire_versions")
    .update({ content, version_label: text(form.get("version_label"), 60) ?? "2025 PAR-Q+", source_note: text(form.get("source_note"), 300) })
    .eq("id", id ?? "")
    .eq("status", "draft");
  if (error) return { error: "Could not save. A locked version can't be edited." };
  if (form.get("intent") === "lock") {
    const problems = validateContent(content);
    if (problems.length) return { error: "Not ready to lock yet.", problems };
    const coach = await requireCoach();
    const { error: lockError } = await supabase
      .from("questionnaire_versions")
      .update({ status: "locked", locked_at: new Date().toISOString(), locked_by: coach.userId })
      .eq("id", id ?? "")
      .eq("status", "draft");
    if (lockError) return { error: "Could not lock this version." };
    redirect(`/coach/settings/questionnaires/${id}`);
  }
  return { saved: true };
}

export async function enableQuestionnaire(_prev: FormState, form: FormData): Promise<FormState> {
  await requireOwner();
  const id = text(form.get("id"), 40);
  const permission = text(form.get("permission_reference"), 300);
  if (!permission) return { error: "Record the permission you received (e.g. 'Email from PAR-Q+ Collaboration, 12 Jan 2027')." };
  if (form.get("confirm") !== "on") return { error: "Confirm that the permission covers this use." };
  const supabase = await createClient();
  const { data: q } = await supabase.from("questionnaire_versions").select("organisation_id, instrument, status").eq("id", id ?? "").maybeSingle();
  if (!q || q.status !== "locked") return { error: "Only a locked version can be switched on." };
  await supabase.from("questionnaire_versions").update({ enabled: false }).eq("organisation_id", q.organisation_id).eq("instrument", q.instrument).eq("enabled", true);
  const { error } = await supabase.from("questionnaire_versions").update({ permission_reference: permission, enabled: true }).eq("id", id ?? "");
  if (error) return { error: "Could not switch this version on." };
  redirect(`/coach/settings/questionnaires/${id}`);
}

export async function disableQuestionnaire(form: FormData) {
  await requireOwner();
  const id = text(form.get("id"), 40);
  const supabase = await createClient();
  await supabase.from("questionnaire_versions").update({ enabled: false }).eq("id", id ?? "");
  redirect(`/coach/settings/questionnaires/${id}`);
}

export async function retireQuestionnaire(form: FormData) {
  await requireOwner();
  const id = text(form.get("id"), 40);
  const supabase = await createClient();
  await supabase.from("questionnaire_versions").update({ enabled: false, status: "retired" }).eq("id", id ?? "").neq("status", "draft");
  redirect("/coach/settings/questionnaires");
}

export async function deleteQuestionnaireDraft(form: FormData) {
  await requireOwner();
  const id = text(form.get("id"), 40);
  const supabase = await createClient();
  await supabase.from("questionnaire_versions").delete().eq("id", id ?? "").eq("status", "draft");
  redirect("/coach/settings/questionnaires");
}
