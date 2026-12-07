"use server";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { fromLocal, overlaps, toLocal, weekStart, weeklyRepeats } from "@/lib/calendar";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string } | undefined;
const text = (v: FormDataEntryValue | null, max = 500) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};

export async function bookAppointment(_prev: FormState, form: FormData): Promise<FormState> {
  const coach = await requireCoach();
  const clientId = text(form.get("client_id"), 40);
  const date = text(form.get("date"), 10);
  const time = text(form.get("time"), 5);
  const minutes = Number(form.get("duration_min"));
  const repeat = Number(form.get("repeat_weeks") || 1);
  if (!clientId) return { error: "Choose a client." };
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !time || !/^\d{2}:\d{2}$/.test(time)) return { error: "Choose a date and start time." };
  if (!Number.isInteger(minutes) || minutes < 10 || minutes > 240) return { error: "Duration must be 10–240 minutes." };
  if (!Number.isInteger(repeat) || repeat < 1 || repeat > 26) return { error: "Repeat for 1–26 weeks." };
  const first = fromLocal(date, time);
  if (Number.isNaN(first.getTime())) return { error: "Check the date and time." };
  const starts = weeklyRepeats(first, repeat);

  const supabase = await createClient();
  const rangeEnd = new Date(starts[starts.length - 1].getTime() + minutes * 60_000);
  const { data: existing } = await supabase
    .from("appointments")
    .select("id, starts_at, ends_at, clients(preferred_name)")
    .eq("coach_id", coach.userId)
    .in("status", ["requested", "confirmed"])
    .lt("starts_at", rangeEnd.toISOString())
    .gt("ends_at", first.toISOString());
  const slots = (existing ?? []).map((e) => ({ id: e.id, startsAt: new Date(e.starts_at), endsAt: new Date(e.ends_at) }));
  for (const s of starts) {
    const clash = overlaps(slots, s, new Date(s.getTime() + minutes * 60_000));
    if (clash.length && form.get("allow_overlap") !== "on") {
      const l = toLocal(clash[0].startsAt);
      return { error: `That overlaps another booking on ${l.date} at ${l.time}. Pick another time, or tick "allow overlap" (e.g. a small group).` };
    }
  }
  const environment = text(form.get("environment"), 10);
  const { error } = await supabase.from("appointments").insert(
    starts.map((s) => ({
      client_id: clientId,
      coach_id: coach.userId,
      starts_at: s.toISOString(),
      ends_at: new Date(s.getTime() + minutes * 60_000).toISOString(),
      environment: ["gym", "home", "outdoor"].includes(environment ?? "") ? environment : null,
      location_note: text(form.get("location_note"), 200),
      notes: text(form.get("notes"), 500),
      status: "confirmed",
    })),
  );
  if (error) return { error: "The booking could not be saved." };
  redirect(`/coach/calendar?week=${weekStart(date)}`);
}

export async function setAppointmentStatus(form: FormData) {
  await requireCoach();
  const id = text(form.get("appointment_id"), 40);
  const status = text(form.get("status"), 20);
  const back = text(form.get("back"), 200) ?? "/coach/calendar";
  if (!id || !status || !["confirmed", "cancelled", "no_show"].includes(status)) return;
  const supabase = await createClient();
  await supabase.from("appointments").update({ status }).eq("id", id);
  redirect(back.startsWith("/coach/") ? back : "/coach/calendar");
}
