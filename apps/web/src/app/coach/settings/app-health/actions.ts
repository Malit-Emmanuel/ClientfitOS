"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toRpcBody } from "@clientfit/telemetry";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const PATH = "/coach/settings/app-health";

export type FeedbackState = { ok?: boolean; error?: string } | undefined;

/** Any signed-in coach can report a problem or suggest an improvement. */
export async function sendFeedback(_prev: FeedbackState, form: FormData): Promise<FeedbackState> {
  await requireCoach();
  const text = String(form.get("message") ?? "").trim();
  const page = String(form.get("page") ?? "").trim();
  if (text.length < 5) return { error: "Please write a little more so the problem is clear." };
  const supabase = await createClient();
  const { error } = await supabase.rpc(
    "log_app_event",
    toRpcBody({ source: "web", kind: "feedback", message: text, route: page || undefined, release: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) }),
  );
  if (error) return { error: "Could not send it. Please try again." };
  revalidatePath(PATH);
  return { ok: true };
}

const STATUSES = ["new", "triaged", "fixed", "ignored"] as const;

/** Owner marks every open row of one problem (same fingerprint) as triaged, fixed or ignored. */
export async function setStatus(form: FormData) {
  const coach = await requireCoach();
  if (coach.role !== "owner") redirect("/coach");
  const fp = String(form.get("fingerprint") ?? "");
  const status = form.get("status");
  if (!/^[0-9a-f]{8}$/.test(fp) || !STATUSES.includes(status as (typeof STATUSES)[number])) return;
  const supabase = await createClient();
  await supabase.from("app_events").update({ status }).eq("fingerprint", fp).in("status", ["new", "triaged"]);
  revalidatePath(PATH);
}
