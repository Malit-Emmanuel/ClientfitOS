"use server";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { monthBounds } from "@/lib/report";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; saved?: boolean } | undefined;
const text = (v: FormDataEntryValue | null, max = 500) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};

export async function createReport(form: FormData) {
  await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  const month = text(form.get("month"), 7);
  if (!clientId || !month || !/^\d{4}-\d{2}$/.test(month)) return;
  const { start, end } = monthBounds(month);
  const supabase = await createClient();
  const id = crypto.randomUUID();
  const { error } = await supabase.from("client_reports").insert({
    id,
    client_id: clientId,
    period_start: start,
    period_end: end,
    language: form.get("language") === "sw" ? "sw" : "en",
  });
  if (error) return;
  redirect(`/coach/clients/${clientId}/reports/${id}`);
}

export async function saveReport(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const id = text(form.get("id"), 40);
  const supabase = await createClient();
  const finalise = form.get("intent") === "final";
  const { data: report } = await supabase.from("client_reports").select("id, client_id, status").eq("id", id ?? "").maybeSingle();
  if (!report) return { error: "Report not found." };
  if (report.status === "final") return { error: "This report is final. Create a new one to change it." };
  const { error } = await supabase
    .from("client_reports")
    .update({
      highlights: text(form.get("highlights"), 3000),
      next_focus: text(form.get("next_focus"), 2000),
      include_projections: form.get("include_projections") === "on",
      language: form.get("language") === "sw" ? "sw" : "en",
      updated_at: new Date().toISOString(),
      ...(finalise ? { status: "final", finalised_at: new Date().toISOString() } : {}),
    })
    .eq("id", report.id);
  if (error) return { error: "The report could not be saved." };
  if (finalise) redirect(`/coach/clients/${report.client_id}/reports/${report.id}`);
  return { saved: true };
}

export async function deleteReportDraft(form: FormData) {
  await requireCoach();
  const id = text(form.get("id"), 40);
  const clientId = text(form.get("client_id"), 40);
  const supabase = await createClient();
  await supabase.from("client_reports").delete().eq("id", id ?? "").eq("status", "draft");
  redirect(`/coach/clients/${clientId}/reports`);
}
