"use server";
import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type AskState = { error?: string } | undefined;

/**
 * Sends the coach's question to the AI gateway on Railway with the coach's own
 * session token. The gateway runs the safety rules, uses approved evidence only,
 * and saves a receipt that waits here for the coach's review.
 */
export async function askAi(_prev: AskState, form: FormData): Promise<AskState> {
  await requireCoach();
  const clientId = String(form.get("client_id") ?? "");
  const question = String(form.get("question") ?? "").trim().slice(0, 1000);
  const language = form.get("language") === "sw" ? "sw" : "en";
  if (question.length < 3) return { error: "Type a question first." };
  const apiUrl = process.env.API_URL;
  if (!apiUrl) return { error: "The AI service address (API_URL) is not set yet." };

  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { error: "Please sign in again." };

  try {
    const res = await fetch(`${apiUrl.replace(/\/$/, "")}/v1/ai/ask`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ clientId, question, language }),
      cache: "no-store",
    });
    if (res.status === 503) return { error: "The AI is switched off until the Anthropic key is added on Railway." };
    if (!res.ok) return { error: "The AI service could not answer. Try again later." };
  } catch {
    return { error: "Could not reach the AI service." };
  }
  revalidatePath(`/coach/clients/${clientId}/ai`);
  return undefined;
}

/** Coach approves, edits or rejects an AI draft. Nothing reaches a client before this. */
export async function reviewAi(form: FormData) {
  const coach = await requireCoach();
  const id = String(form.get("id") ?? "");
  const clientId = String(form.get("client_id") ?? "");
  const decision = String(form.get("decision") ?? "");
  if (!["approved", "edited", "rejected"].includes(decision)) return;
  const supabase = await createClient();
  const update: Record<string, unknown> = { review_status: decision, reviewed_by: coach.userId, reviewed_at: new Date().toISOString() };
  if (decision === "edited") {
    const { data } = await supabase.from("recommendations").select("content").eq("id", id).maybeSingle();
    const edited = String(form.get("text") ?? "").trim().slice(0, 4000);
    if (!edited) return;
    update.content = { ...(data?.content as object), edited_text: edited };
  }
  await supabase.from("recommendations").update(update).eq("id", id);
  revalidatePath(`/coach/clients/${clientId}/ai`);
}
