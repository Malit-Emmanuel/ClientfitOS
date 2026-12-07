"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

async function requireOwner() {
  const coach = await requireCoach();
  if (coach.role !== "owner") redirect("/coach");
  return coach;
}
const id = (v: FormDataEntryValue | null) => (typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v) ? v : null);

/** Approve or retire one evidence card. Only approved cards ever reach the AI. */
export async function reviewChunk(form: FormData) {
  const owner = await requireOwner();
  const chunkId = id(form.get("id"));
  const decision = form.get("decision");
  if (!chunkId || (decision !== "approved" && decision !== "retired" && decision !== "proposed")) return;
  const supabase = await createClient();
  await supabase
    .from("evidence_chunks")
    .update({
      status: decision,
      reviewed_by: decision === "proposed" ? null : owner.userId,
      reviewed_at: decision === "proposed" ? null : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", chunkId);
  revalidatePath("/coach/settings/evidence");
}

/** Approve a source and decide whether the AI may use it (after checking its licence). */
export async function reviewSource(form: FormData) {
  const owner = await requireOwner();
  const sourceId = id(form.get("id"));
  const decision = form.get("decision");
  if (!sourceId) return;
  const supabase = await createClient();
  const approved = decision === "approve";
  await supabase
    .from("evidence_sources")
    .update({
      status: approved ? "approved" : decision === "retire" ? "retired" : "proposed",
      ai_use_allowed: approved && form.get("ai_use_allowed") === "on",
      reviewed_by: approved ? owner.userId : null,
      review_date: approved ? new Date().toISOString().slice(0, 10) : null,
    })
    .eq("id", sourceId);
  revalidatePath("/coach/settings/evidence");
}

export type EvalState = { error?: string; started?: boolean } | undefined;

/** Starts the 50-question golden test on the AI gateway (Railway). The report appears below when done. */
export async function startEval(_prev: EvalState, form: FormData): Promise<EvalState> {
  await requireOwner();
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return { error: "The AI service address (API_URL) is not set yet." };
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { error: "Please sign in again." };
  try {
    const res = await fetch(`${apiUrl.replace(/\/$/, "")}/v1/ai/eval`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ library: form.get("library") === "proposed_and_approved" ? "proposed_and_approved" : "approved" }),
      cache: "no-store",
    });
    if (res.status === 503) return { error: "The AI is switched off until the Anthropic key is added on Railway." };
    if (!res.ok) return { error: "The AI service could not start the test." };
  } catch {
    return { error: "Could not reach the AI service." };
  }
  revalidatePath("/coach/settings/evidence");
  return { started: true };
}
