import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { addDays, fromLocal, toLocal, weekStart } from "@/lib/calendar";
import { StatusBadge } from "@/components/StatusBadge";
import { card } from "@/components/ui";
import { setAppointmentStatus } from "./actions";
import { BookingForm } from "./BookingForm";

const STATUS: Record<string, { tone: "green" | "amber" | "red" | "grey"; text: string }> = {
  confirmed: { tone: "amber", text: "Booked" },
  requested: { tone: "amber", text: "Requested" },
  completed: { tone: "green", text: "Session logged" },
  cancelled: { tone: "grey", text: "Cancelled" },
  no_show: { tone: "red", text: "Didn't attend" },
};

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ week?: string; client?: string }> }) {
  const { week, client } = await searchParams;
  const today = toLocal(new Date()).date;
  const monday = weekStart(week && /^\d{4}-\d{2}-\d{2}$/.test(week) ? week : today);
  const sunday = addDays(monday, 6);
  const supabase = await createClient();
  const [{ data: appts }, { data: clients }] = await Promise.all([
    supabase
      .from("appointments")
      .select("id, client_id, starts_at, ends_at, status, environment, location_note, notes, session_id, clients(preferred_name)")
      .gte("starts_at", fromLocal(monday, "00:00").toISOString())
      .lt("starts_at", fromLocal(addDays(monday, 7), "00:00").toISOString())
      .order("starts_at"),
    supabase.from("clients").select("id, preferred_name").eq("status", "active").order("preferred_name"),
  ]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const dayName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  const back = `/coach/calendar?week=${monday}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Calendar</h1>
        <div className="flex items-center gap-2 text-sm">
          <Link href={`/coach/calendar?week=${addDays(monday, -7)}`} className="rounded-lg border border-zinc-300 px-3 py-1.5">← Previous</Link>
          <Link href="/coach/calendar" className="rounded-lg border border-zinc-300 px-3 py-1.5">This week</Link>
          <Link href={`/coach/calendar?week=${addDays(monday, 7)}`} className="rounded-lg border border-zinc-300 px-3 py-1.5">Next →</Link>
        </div>
      </div>
      <p className="text-sm text-zinc-700">{dayName(monday)} – {dayName(sunday)} · Nairobi time</p>

      <details className={card} open={!!client}>
        <summary className="cursor-pointer text-lg font-semibold text-zinc-900">Book a session</summary>
        <BookingForm clients={clients ?? []} defaultClient={client} defaultDate={today < monday ? monday : today} />
      </details>

      <div className="flex flex-col gap-3">
        {days.map((d) => {
          const list = (appts ?? []).filter((a) => toLocal(new Date(a.starts_at)).date === d);
          return (
            <section key={d} className={`${card} ${d === today ? "border-orange-600" : ""}`}>
              <h2 className="font-semibold text-zinc-900">{dayName(d)}{d === today ? " · today" : ""}</h2>
              {list.length === 0 ? <p className="mt-1 text-sm text-zinc-600">Nothing booked.</p> : null}
              <ul className="mt-2 divide-y divide-zinc-100">
                {list.map((a) => {
                  const s = STATUS[a.status] ?? STATUS.confirmed;
                  const name = (a.clients as unknown as { preferred_name: string } | null)?.preferred_name ?? "Client";
                  return (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                      <div>
                        <p className="font-medium text-zinc-900">
                          {toLocal(new Date(a.starts_at)).time}–{toLocal(new Date(a.ends_at)).time} ·{" "}
                          <Link href={`/coach/clients/${a.client_id}`} className="text-orange-800 underline">{name}</Link>
                        </p>
                        <p className="text-zinc-700">{[a.environment, a.location_note, a.notes].filter(Boolean).join(" · ")}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge tone={s.tone}>{s.text}</StatusBadge>
                        {a.session_id ? (
                          <Link href={`/coach/clients/${a.client_id}/sessions/${a.session_id}`} className="text-orange-800 underline">Open session</Link>
                        ) : a.status === "confirmed" ? (
                          <>
                            <Link href={`/coach/clients/${a.client_id}/sessions?appointment=${a.id}`} className="theme-fixed rounded-lg bg-orange-700 px-3 py-1.5 font-semibold text-white">Start session</Link>
                            {(["no_show", "cancelled"] as const).map((st) => (
                              <form key={st} action={setAppointmentStatus}>
                                <input type="hidden" name="appointment_id" value={a.id} />
                                <input type="hidden" name="status" value={st} />
                                <input type="hidden" name="back" value={back} />
                                <button type="submit" className="text-zinc-700 underline">{st === "no_show" ? "Didn't attend" : "Cancel"}</button>
                              </form>
                            ))}
                          </>
                        ) : a.status === "cancelled" || a.status === "no_show" ? (
                          <form action={setAppointmentStatus}>
                            <input type="hidden" name="appointment_id" value={a.id} />
                            <input type="hidden" name="status" value="confirmed" />
                            <input type="hidden" name="back" value={back} />
                            <button type="submit" className="text-zinc-700 underline">Restore</button>
                          </form>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
