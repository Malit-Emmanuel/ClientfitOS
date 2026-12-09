import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getReadiness } from "@/lib/clients";
import { StatusBadge } from "@/components/StatusBadge";
import { card } from "@/components/ui";
import { StartSessionForm } from "./StartSessionForm";
import { TodayWorkout } from "@/components/TodayWorkout";
import { toLocal } from "@/lib/calendar";
import type { ExerciseOption } from "../programmes/[pid]/AddItemForm";

const TONE: Record<string, "green" | "amber" | "red" | "grey"> = { completed: "green", modified: "amber", attempted: "red", skipped: "grey", planned: "amber" };
const LABEL: Record<string, string> = { completed: "Completed", modified: "Modified", attempted: "Stopped early", skipped: "Skipped", planned: "In progress" };

export default async function SessionsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ appointment?: string; scheduled?: string }> }) {
  const { id } = await params;
  const { appointment, scheduled } = await searchParams;
  const supabase = await createClient();
  await supabase.rpc("end_overdue_sessions");
  const [{ data: client }, { data: active }, { data: sessions }, readiness, { data: exercises }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("programmes").select("id, title, environment").eq("client_id", id).eq("status", "active").maybeSingle(),
    supabase.from("sessions").select("id, day_label, status, scheduled_at, started_at, completed_at, session_rpe, duration_min, pain_reported, skip_reason, ended_automatically, set_logs(status)").eq("client_id", id).order("scheduled_at", { ascending: false }).limit(50),
    getReadiness(id),
    supabase.from("exercises").select("id, code, name_en, name_sw, body_part, muscles, target, equipment").eq("is_published", true).order("code"),
  ]);
  const options: ExerciseOption[] = (exercises ?? []).map((e) => ({
    id: e.id,
    label: `${e.code ?? ""} ${e.name_en}`.trim(),
    group: e.body_part ?? null,
    search: [e.name_sw, e.target, ...(e.muscles ?? []), ...(e.equipment ?? [])].filter(Boolean).join(" "),
    fits: true,
    missing: [],
  }));
  if (!client) notFound();
  let days: string[] = [];
  if (active) {
    const { data: items } = await supabase.from("programme_items").select("day_label").eq("programme_id", active.id);
    days = [...new Set((items ?? []).map((i) => i.day_label))].sort();
  }
  const date = (s: string) => new Date(s).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const todayDate = toLocal(new Date()).date;
  const todays = (sessions ?? []).filter((s) => s.status !== "skipped" && toLocal(new Date(s.started_at ?? s.scheduled_at)).date === todayDate);
  const startBody = readiness.readyToTrain ? (
    <StartSessionForm clientId={id} programme={active ? { id: active.id, title: active.title, environment: active.environment } : null} days={days} appointmentId={appointment} options={options} />
  ) : (
    <p className="mt-2 text-sm text-amber-900">Not ready to train yet: record consent and a valid PAR-Q+ clearance first.</p>
  );

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Sessions</h1>
      {scheduled ? <p role="status" className="rounded-xl border-2 border-orange-600 px-3 py-2 text-sm text-zinc-900">Workout scheduled. It&apos;s in the list below; open it and press Start working out now when the client arrives.</p> : null}
      {todays.length ? <TodayWorkout clientId={id} sessions={todays} hideStart /> : null}
      {todays.length && !appointment ? (
        <details className={`${card} group`}>
          <summary className="cursor-pointer list-none text-sm font-semibold text-zinc-900">
            <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full border border-zinc-400 text-xs group-open:rotate-45">+</span>
            Add another workout today
          </summary>
          <div className="mt-2">{startBody}</div>
        </details>
      ) : (
        <section className={card}>
          <h2 className="display text-xl text-zinc-950 lg:text-2xl">Start a session</h2>
          {appointment ? <p className="mt-1 text-sm text-zinc-700">This session will be linked to the booked appointment.</p> : null}
          {startBody}
        </section>
      )}
      {sessions?.length ? (
        <ul className={`${card} divide-y divide-zinc-100 p-0`}>
          {sessions.map((s) => (
            <li key={s.id}>
              <Link href={`/coach/clients/${id}/sessions/${s.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-zinc-50">
                <div>
                  <p className="font-medium text-zinc-900">{s.day_label ?? "Free session"} · {date(s.started_at ?? s.scheduled_at)}</p>
                  <p className="text-sm text-zinc-700">
                    {[s.duration_min ? `${s.duration_min} min` : null, s.session_rpe ? `RPE ${s.session_rpe}` : null, s.pain_reported ? "pain reported" : null, s.skip_reason ? `reason: ${s.skip_reason}` : null, s.ended_automatically ? "ended after 2 hours" : null].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <StatusBadge tone={TONE[s.status] ?? "grey"}>{!s.started_at && !s.completed_at ? "Scheduled" : LABEL[s.status] ?? s.status}</StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-700">No sessions logged yet.</p>
      )}
    </div>
  );
}
