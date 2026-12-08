"use server";
import { revalidatePath } from "next/cache";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { toLocal } from "@/lib/calendar";
import { dueDate, isRequestKind, isRequestStatus } from "@/lib/privacy";

export type FormState = { error?: string; ok?: boolean } | undefined;

const text = (v: FormDataEntryValue | null, max = 1000) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};
const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export async function logRequest(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  const kind = text(form.get("kind"), 20);
  if (!clientId) return { error: "Missing client." };
  if (!isRequestKind(kind)) return { error: "Choose what the client asked for." };
  const today = toLocal(new Date()).date;
  const received = text(form.get("received_on"), 10) ?? today;
  if (!isDate(received) || received > today) return { error: "The date received can't be in the future." };

  const supabase = await createClient();
  const { error } = await supabase.from("data_requests").insert({
    client_id: clientId,
    kind,
    details: text(form.get("details")),
    received_at: new Date(`${received}T12:00:00+03:00`).toISOString(),
    due_on: dueDate(kind, received),
  });
  if (error) return { error: "The request could not be saved." };
  revalidatePath(`/coach/clients/${clientId}/privacy`);
  return { ok: true };
}

export async function updateRequest(form: FormData): Promise<void> {
  await requireCoach();
  const id = text(form.get("request_id"), 40);
  const clientId = text(form.get("client_id"), 40);
  const status = text(form.get("status"), 20);
  if (!id || !clientId || !isRequestStatus(status)) return;
  const done = status === "completed" || status === "rejected";
  const supabase = await createClient();
  await supabase
    .from("data_requests")
    .update({ status, resolution: text(form.get("resolution")), resolved_at: done ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("client_id", clientId);
  revalidatePath(`/coach/clients/${clientId}/privacy`);
}
