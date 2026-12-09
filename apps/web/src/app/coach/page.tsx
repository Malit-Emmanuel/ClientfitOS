import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireCoach } from "@/lib/auth";
import { addDays, fromLocal, toLocal, weekStart } from "@/lib/calendar";
import { ENV_LABELS } from "@/lib/labels";
import { daysLeft, isRequestKind, KIND_TEXT } from "@/lib/privacy";

const DAY = 86_400_000;

export default async function CoachHome() {
  const coach = await requireCoach();
  const supabase = await createClient();
  const now = new Date();
  const today = toLocal(now).date;
  const monday = weekStart(today);
  const weekAgo = new Date(now.getTime() - 7 * DAY).toISOString();

  const [
    { data: activeClients },
    { count: weekCount },
    { data: todays },
    { data: recentCheckIns },
    { count: draftCount },
    { data: incidents },
    { data: screenings },
    { data: privacyRequests },
    { data: backupRuns },
  ] = await Promise.all([
    supabase.from("clients").select("id, preferred_name").eq("status", "active"),
    supabase
      .from("appointments")
      .select("id", { count: "exact", head: true })
      .in("status", ["confirmed", "completed"])
      .gte("starts_at", fromLocal(monday, "00:00").toISOString())
      .lt("starts_at", fromLocal(addDays(monday, 7), "00:00").toISOString()),
    supabase
      .from("appointments")
      .select("id, client_id, starts_at, environment, location_note, notes, session_id, clients(preferred_name)")
      .in("status", ["confirmed", "completed"])
      .gte("starts_at", fromLocal(today, "00:00").toISOString())
      .lt("starts_at", fromLocal(addDays(today, 1), "00:00").toISOString())
      .order("starts_at"),
    supabase.from("wellbeing_checkins").select("client_id").gte("checked_at", weekAgo),
    supabase.from("recommendations").select("id", { count: "exact", head: true }).eq("review_status", "pending"),
    supabase.from("safety_incidents").select("id, client_id, kind, clients(preferred_name)").neq("status", "closed").order("occurred_at", { ascending: false }),
    supabase.from("screenings").select("client_id, valid_until"),
    supabase.from("data_requests").select("id, client_id, kind, due_on, clients(preferred_name)").in("status", ["open", "in_progress"]).order("due_on"),
    coach.role === "owner"
      ? supabase.from("backup_runs").select("ok, finished_at, message").order("finished_at", { ascending: false }).limit(20)
      : Promise.resolve({ data: null }),
  ]);

  const active = activeClients ?? [];
  const nameOf = new Map(active.map((c) => [c.id, c.preferred_name as string]));
  const checkedIn = new Set((recentCheckIns ?? []).map((c) => c.client_id));
  const checkInsDue = active.filter((c) => !checkedIn.has(c.id)).length;

  // PAR-Q+ that has run out, or runs out within 30 days (latest screening per active client).
  const latest = new Map<string, string>();
  for (const s of screenings ?? []) {
    if (s.valid_until && (!latest.has(s.client_id) || s.valid_until > latest.get(s.client_id)!)) latest.set(s.client_id, s.valid_until);
  }
  const soon = new Date(now.getTime() + 30 * DAY);
  const expiring = [...latest.entries()]
    .filter(([id, until]) => nameOf.has(id) && new Date(until) <= soon)
    .map(([id, until]) => ({ id, name: nameOf.get(id)!, days: Math.ceil((new Date(until).getTime() - now.getTime()) / DAY) }));

  const embeddedName = (c: unknown) => (Array.isArray(c) ? c[0]?.preferred_name : (c as { preferred_name?: string } | null)?.preferred_name) ?? "Client";
  const sessions = todays ?? [];
  // Which of today's booked sessions are already running or done.
  const linkedIds = sessions.map((a) => a.session_id).filter((x): x is string => !!x);
  const { data: linked } = linkedIds.length ? await supabase.from("sessions").select("id, completed_at, status").in("id", linkedIds) : { data: [] };
  const sessionState = new Map((linked ?? []).map((x) => [x.id, x.completed_at ? (x.status === "skipped" ? "skipped" : "done") : "running"]));
  const openIncidents = incidents ?? [];
  // Privacy requests overdue or due within 3 days.
  const privacyDue = (privacyRequests ?? [])
    .map((r) => ({ ...r, left: r.due_on ? daysLeft(r.due_on, today) : 99 }))
    .filter((r) => r.left <= 3);
  // Owner only: nightly backup missing, failed, or older than 36 hours.
  const lastGood = (backupRuns ?? []).find((r) => r.ok);
  const lastRun = backupRuns?.[0];
  const goodAgeHours = lastGood ? (now.getTime() - new Date(lastGood.finished_at).getTime()) / 3_600_000 : Infinity;
  const backupAlert =
    coach.role !== "owner"
      ? null
      : !lastGood
        ? lastRun
          ? "The nightly backup has not passed its restore check yet."
          : "No tested backup yet. Turn on the nightly backup before real client data goes in."
        : lastRun && !lastRun.ok
          ? `Last night's backup failed. The last good one is ${Math.round(goodAgeHours)} hours old.`
          : goodAgeHours > 36
            ? `The last good backup is ${Math.round(goodAgeHours / 24)} days old. Check the backup job on Railway.`
            : null;
  const needsCount = openIncidents.length + expiring.length + privacyDue.length + (backupAlert ? 1 : 0);

  const hour = Number(toLocal(now).time.slice(0, 2));
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const firstName = coach.displayName?.split(" ")[0];
  const dateLabel = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Nairobi" });

  const tiles = [
    { label: "Active clients", value: active.length, href: "/coach/clients", tone: "theme-fixed bg-zinc-950 text-white", sub: "text-zinc-400" },
    { label: "Sessions this week", value: weekCount ?? 0, href: "/coach/calendar", tone: "theme-fixed bg-orange-600 text-zinc-950", sub: "text-zinc-950 font-semibold" },
    { label: "Check-ins due", value: checkInsDue, href: "/coach/clients", tone: "bg-zinc-100 text-zinc-950", sub: "text-zinc-600", hint: "No check-in in 7 days" },
    { label: "AI drafts to review", value: draftCount ?? 0, href: "/coach/clients", tone: "bg-zinc-100 text-orange-700", sub: "text-zinc-600" },
  ];

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-zinc-600">{dateLabel}</p>
          <h1 className="display mt-2 text-[clamp(4.5rem,11vw,9rem)] [--split:46%]">
            <span className="split-text table">Today</span>
            <span className="split-text table">we train</span>
          </h1>
        </div>
        <p className="max-w-sm text-sm leading-relaxed text-zinc-800 sm:text-base">
          {greeting}{firstName ? `, ${firstName}` : ""}. {sessions.length === 0 ? "No sessions booked today" : `${sessions.length} session${sessions.length === 1 ? "" : "s"} today`}
          {needsCount ? ` and ${needsCount} thing${needsCount === 1 ? "" : "s"} that need${needsCount === 1 ? "s" : ""} you first.` : "."}
        </p>
      </section>

      <section aria-label="This week" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className={`rounded-2xl p-4 transition hover:-translate-y-0.5 hover:shadow-md ${t.tone}`}>
            <p className={`text-xs uppercase tracking-[0.08em] ${t.sub}`}>{t.label}</p>
            <p className="display mt-1 text-4xl lg:text-5xl">{t.value}</p>
            {t.hint ? <p className={`mt-1 text-xs ${t.sub}`}>{t.hint}</p> : null}
          </Link>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 className="display text-xl text-zinc-950 lg:text-2xl">Today&apos;s sessions</h2>
            <Link href="/coach/calendar" className="text-sm font-semibold text-orange-800 underline">Calendar</Link>
          </div>
          {sessions.length ? (
            <ul className="flex flex-col gap-2.5">
              {sessions.map((a) => (
                <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-zinc-200 px-3 py-3 sm:gap-4 sm:px-4">
                  <span className="display w-14 shrink-0 text-2xl">{toLocal(new Date(a.starts_at)).time}</span>
                  <span className="min-w-0 flex-1">
                    <Link href={`/coach/clients/${a.client_id}`} className="font-bold text-zinc-950 hover:underline">{embeddedName(a.clients)}</Link>
                    <span className="block truncate text-sm text-zinc-600">
                      {[a.environment ? ENV_LABELS[a.environment] : null, a.location_note, a.notes].filter(Boolean).join(" · ") || "Session"}
                    </span>
                  </span>
                  {a.session_id && sessionState.get(a.session_id) === "done" ? (
                    <Link href={`/coach/clients/${a.client_id}/sessions/${a.session_id}`} className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-emerald-800">
                      <span aria-hidden className="theme-fixed flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[11px] text-white">✓</span>
                      Done
                    </Link>
                  ) : a.session_id ? (
                    <Link href={`/coach/clients/${a.client_id}/sessions/${a.session_id}`} className="shrink-0 text-sm font-semibold text-orange-800">
                      {sessionState.get(a.session_id) === "skipped" ? "Skipped" : "In progress"}
                    </Link>
                  ) : (
                    <Link
                      href={`/coach/clients/${a.client_id}/sessions?appointment=${a.id}`}
                      className="theme-fixed shrink-0 rounded-full bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
                    >
                      Start
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl border border-dashed border-zinc-300 p-5 text-sm text-zinc-700">
              Nothing booked for today. <Link href="/coach/calendar" className="font-semibold text-orange-800 underline">Book a session</Link>
            </p>
          )}
        </div>

        <div className="min-w-0">
          <h2 className="display mb-3 text-xl text-zinc-950 lg:text-2xl">Needs <span className="text-orange-700">you</span></h2>
          {needsCount ? (
            <div className="flex flex-col gap-2.5">
              {backupAlert && (
                <div className="rounded-2xl border border-red-300 bg-red-50 p-4">
                  <p className="font-bold text-zinc-950">Backups · needs attention</p>
                  <p className="mt-1 text-sm text-zinc-800">{backupAlert}</p>
                </div>
              )}
              {openIncidents.map((inc) => (
                <Link key={inc.id} href={`/coach/clients/${inc.client_id}`} className="rounded-2xl border border-orange-300 bg-orange-50 p-4 hover:border-orange-600">
                  <p className="font-bold text-zinc-950">{embeddedName(inc.clients)} · safety incident open</p>
                  <p className="mt-1 text-sm text-zinc-800">{inc.kind.replaceAll("_", " ")}. Record the follow-up before training again.</p>
                </Link>
              ))}
              {privacyDue.map((r) => (
                <Link key={r.id} href={`/coach/clients/${r.client_id}/privacy`} className="rounded-2xl border border-red-300 bg-red-50 p-4 hover:border-red-600">
                  <p className="font-bold text-zinc-950">
                    {embeddedName(r.clients)} · privacy request {r.left < 0 ? `overdue by ${-r.left} day${r.left === -1 ? "" : "s"}` : r.left === 0 ? "due today" : `due in ${r.left} day${r.left === 1 ? "" : "s"}`}
                  </p>
                  <p className="mt-1 text-sm text-zinc-800">{isRequestKind(r.kind) ? KIND_TEXT[r.kind].label : r.kind}. The law sets this deadline.</p>
                </Link>
              ))}
              {expiring.map((e) => (
                <Link key={e.id} href={`/coach/clients/${e.id}/screening/new`} className="rounded-2xl bg-zinc-100 p-4 hover:bg-zinc-200">
                  <p className="font-bold text-zinc-950">
                    {e.name} · PAR-Q+ {e.days < 0 ? "has expired" : e.days === 0 ? "expires today" : `expires in ${e.days} day${e.days === 1 ? "" : "s"}`}
                  </p>
                  <p className="mt-1 text-sm text-zinc-800">Book a re-screen.</p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl bg-zinc-100 p-4 text-sm text-zinc-800">All clear. No open safety incidents, PAR-Q+ renewals, privacy deadlines or backup problems.</p>
          )}
        </div>
      </section>
    </div>
  );
}
