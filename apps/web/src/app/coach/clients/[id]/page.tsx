import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ageFrom, getReadiness } from "@/lib/clients";
import { PURPOSE_TEXT, type Purpose } from "@/lib/consent";
import { StatusBadge, screeningBadge } from "@/components/StatusBadge";
import { card, primaryButton, secondaryButton } from "@/components/ui";
import { withdrawConsent } from "../actions";
import { closeIncident, setGoalStatus } from "@/app/coach/clients/records-actions";
import { ENV_LABELS, GOAL_LABELS } from "@/lib/labels";
import { formatValue } from "@/lib/measures";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();

  const [readiness, { data: consents }, { data: screenings }, { data: goals }, { data: environments }, { data: latestMeasures }, { data: types }, { data: programmes }, { data: incidents }, { data: lastCheckIn }, { data: nutrition }, { data: upcoming }] = await Promise.all([
    getReadiness(id),
    supabase.from("consent_records").select("id, purpose, notice_version, language, method, granted_at, withdrawn_at, evidence_path").eq("client_id", id).order("granted_at", { ascending: false }),
    supabase.from("screenings").select("id, instrument_version, outcome, restrictions, screened_at, valid_until, outcome_overridden, override_reason, form_path").eq("client_id", id).order("screened_at", { ascending: false }),
    supabase.from("goals").select("id, goal_type, description, baseline_value, target_value, unit, target_date, status, is_primary").eq("client_id", id).order("is_primary", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("client_equipment").select("environment, equipment, space_notes").eq("client_id", id),
    supabase.from("measurements").select("type_code, value, unit, measured_at, quality_flag").eq("client_id", id).eq("is_current", true).order("measured_at", { ascending: false }),
    supabase.from("measurement_types").select("code, name_en"),
    supabase.from("programmes").select("id, title, version, status").eq("client_id", id).in("status", ["active", "draft"]).order("created_at", { ascending: false }),
    supabase.from("safety_incidents").select("id, kind, description, occurred_at, status").eq("client_id", id).neq("status", "closed").order("occurred_at", { ascending: false }),
    supabase.from("wellbeing_checkins").select("checked_at, sleep_hours, energy, recovery, stress").eq("client_id", id).order("checked_at", { ascending: false }).limit(1),
    supabase.from("nutrition_profiles").select("disclosure_level, is_paused").eq("client_id", id).maybeSingle(),
    supabase.from("appointments").select("id, starts_at, location_note").eq("client_id", id).eq("status", "confirmed").gte("starts_at", new Date().toISOString()).order("starts_at").limit(5),
  ]);
  const typeName = new Map((types ?? []).map((t) => [t.code, t.name_en]));
  const latestByType = new Map<string, NonNullable<typeof latestMeasures>[number]>();
  for (const m of latestMeasures ?? []) if (!latestByType.has(m.type_code)) latestByType.set(m.type_code, m);
  const needsCheck = (latestMeasures ?? []).some((m) => m.quality_flag === "needs_verification");
  const date = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/coach/clients" className="text-sm text-orange-800 underline">← Clients</Link>
          <h1 className="mt-1 text-2xl font-bold text-zinc-900">{client.preferred_name}</h1>
          <p className="text-sm text-zinc-600">
            {client.full_name ? `${client.full_name} · ` : ""}{ageFrom(client.date_of_birth)} yrs · {client.preferred_language === "sw" ? "Kiswahili" : "English"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
        <Link href={`/coach/clients/${id}/progress`} className="rounded-lg bg-zinc-950 px-3 py-1.5 text-sm font-semibold text-white">Progress</Link>
        <Link href={`/coach/clients/${id}/reports`} className="rounded-lg border border-zinc-950 px-3 py-1.5 text-sm font-semibold text-zinc-950">Reports</Link>
        <Link href={`/coach/clients/${id}/ai`} className="rounded-lg border border-orange-700 px-3 py-1.5 text-sm font-semibold text-orange-800">AI assistant</Link>
        {readiness.readyToTrain ? (
          <StatusBadge tone="green">Ready to train</StatusBadge>
        ) : (
          <StatusBadge tone="amber">Not ready to train yet</StatusBadge>
        )}
        </div>
      </div>

      {!readiness.readyToTrain ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Before training starts:</p>
          <ul className="mt-1 list-disc pl-5">
            {!readiness.consentComplete ? (
              <li>Record consent for: {readiness.missingConsents.map((p) => PURPOSE_TEXT[p].en.title).join(", ")}.</li>
            ) : null}
            {readiness.screening === "none" ? <li>Record the client&apos;s PAR-Q+.</li> : null}
            {readiness.screening === "pending" ? <li>The client answered YES on page 1: complete the PAR-Q+ follow-up questions.</li> : null}
            {readiness.screening === "refer" ? <li>Refer the client to a qualified health professional and record their clearance before training.</li> : null}
            {readiness.screening === "expired" ? <li>The PAR-Q+ is older than 12 months: repeat it.</li> : null}
            {readiness.openRedFlag ? <li>A red-flag safety incident is open: record the follow-up (e.g. health professional&apos;s advice) before training again.</li> : null}
          </ul>
        </div>
      ) : null}

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">Consent</h2>
          <div className="flex flex-wrap gap-2">
            <Link href={`/coach/clients/${id}/consent-form?lang=${client.preferred_language}`} className={secondaryButton} target="_blank">Print consent form</Link>
            <Link href={`/coach/clients/${id}/consent/new`} className={primaryButton}>Record consent</Link>
          </div>
        </div>
        {consents?.length ? (
          <ul className="mt-4 divide-y divide-zinc-100">
            {consents.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                <div>
                  <p className="font-medium text-zinc-900">{PURPOSE_TEXT[c.purpose as Purpose]?.en.title ?? c.purpose}</p>
                  <p className="text-zinc-600">
                    Agreed {date(c.granted_at)} · {c.language === "sw" ? "Kiswahili" : "English"} form · {c.notice_version}
                    {c.evidence_path ? " · signed form on file" : " · no scan uploaded"}
                  </p>
                </div>
                {c.withdrawn_at ? (
                  <StatusBadge tone="grey">Withdrawn {date(c.withdrawn_at)}</StatusBadge>
                ) : (
                  <form action={withdrawConsent}>
                    <input type="hidden" name="consent_id" value={c.id} />
                    <input type="hidden" name="client_id" value={id} />
                    <button type="submit" className="text-sm text-red-800 underline">Record withdrawal</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-zinc-600">No consent recorded yet. Print the form, go through it with the client, then record what they agreed to.</p>
        )}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">Readiness screening (PAR-Q+)</h2>
          <Link href={`/coach/clients/${id}/screening/new`} className={primaryButton}>Record PAR-Q+</Link>
        </div>
        <div className="mt-2">{screeningBadge(readiness.screening)}</div>
        {screenings?.length ? (
          <ul className="mt-4 divide-y divide-zinc-100">
            {screenings.map((s) => (
              <li key={s.id} className="py-2 text-sm">
                <p className="font-medium text-zinc-900">
                  {s.instrument_version} · completed {date(s.screened_at)} · repeat by {date(s.valid_until)}
                </p>
                <p className="text-zinc-600">
                  Outcome: {s.outcome}{s.outcome_overridden ? ` (set by coach: ${s.override_reason})` : ""}
                  {s.form_path ? " · signed form on file" : " · no scan uploaded"}
                </p>
                {s.restrictions ? <p className="text-zinc-800">Restrictions: {s.restrictions}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      {incidents?.length ? (
        <section className="rounded-xl border-2 border-red-300 bg-red-50 p-5">
          <h2 className="text-lg font-semibold text-red-950">Open safety incidents</h2>
          <ul className="mt-2 flex flex-col gap-3">
            {incidents.map((inc) => (
              <li key={inc.id} className="text-sm text-red-950">
                <p className="font-medium">{inc.kind.replaceAll("_", " ")} · {date(inc.occurred_at)}</p>
                <p>{inc.description}</p>
                <form action={closeIncident} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="incident_id" value={inc.id} />
                  <input type="hidden" name="client_id" value={id} />
                  <input name="follow_up" required maxLength={1000} placeholder="Follow-up, e.g. cleared by clinician on 12 Dec; resume at lower intensity" className="min-w-0 flex-1 rounded-lg border border-red-300 bg-white px-3 py-2 text-sm" />
                  <button type="submit" className="rounded-lg bg-red-700 px-3 py-2 text-sm font-semibold text-white">Close incident</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">Programmes</h2>
          <div className="flex gap-2">
            <Link href={`/coach/clients/${id}/sessions`} className={secondaryButton}>Sessions</Link>
            <Link href={`/coach/clients/${id}/programmes`} className={secondaryButton}>All</Link>
            <Link href={`/coach/clients/${id}/programmes/new`} className={primaryButton}>New programme</Link>
          </div>
        </div>
        {programmes?.length ? (
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {programmes.map((p) => (
              <li key={p.id} className="flex items-center gap-2">
                <StatusBadge tone={p.status === "active" ? "green" : "amber"}>{p.status}</StatusBadge>
                <Link href={`/coach/clients/${id}/programmes/${p.id}`} className="font-medium text-orange-800 underline">{p.title} (v{p.version})</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-zinc-700">No active or draft programme.</p>
        )}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">Upcoming sessions</h2>
          <Link href={`/coach/calendar?client=${id}`} className={secondaryButton}>Book</Link>
        </div>
        {upcoming?.length ? (
          <ul className="mt-3 flex flex-col gap-1 text-sm text-zinc-900">
            {upcoming.map((a) => (
              <li key={a.id}>
                {new Date(a.starts_at).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" })}
                {a.location_note ? ` · ${a.location_note}` : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-zinc-700">Nothing booked.</p>
        )}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">Wellbeing and food</h2>
          <div className="flex gap-2">
            <Link href={`/coach/clients/${id}/wellbeing`} className={secondaryButton}>Check-ins</Link>
            <Link href={`/coach/clients/${id}/nutrition`} className={secondaryButton}>Food</Link>
          </div>
        </div>
        <p className="mt-3 text-sm text-zinc-800">
          {lastCheckIn?.[0]
            ? `Last check-in ${date(lastCheckIn[0].checked_at)}: sleep ${lastCheckIn[0].sleep_hours ?? "—"} h · energy ${lastCheckIn[0].energy ?? "—"}/5 · recovery ${lastCheckIn[0].recovery ?? "—"}/5 · stress ${lastCheckIn[0].stress ?? "—"}/5`
            : "No check-ins yet."}
        </p>
        <p className="mt-1 text-sm text-zinc-800">
          Food: {nutrition ? `level ${nutrition.disclosure_level}${nutrition.is_paused ? " (paused)" : ""}` : "nothing shared (level 0)"}
        </p>
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">Goals</h2>
          <Link href={`/coach/clients/${id}/goals/new`} className={primaryButton}>Add goal</Link>
        </div>
        {goals?.length ? (
          <ul className="mt-3 divide-y divide-zinc-100">
            {goals.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                <div>
                  <p className="font-medium text-zinc-900">
                    {GOAL_LABELS[g.goal_type] ?? g.goal_type}{g.is_primary ? " · main goal" : ""}
                  </p>
                  <p className="text-zinc-700">
                    {g.description ?? ""}
                    {g.target_value !== null ? ` · ${g.baseline_value ?? "?"} → ${g.target_value} ${g.unit ?? ""}` : ""}
                    {g.target_date ? ` · by ${date(g.target_date)}` : ""}
                  </p>
                </div>
                <form action={setGoalStatus} className="flex items-center gap-2">
                  <input type="hidden" name="goal_id" value={g.id} />
                  <input type="hidden" name="client_id" value={id} />
                  <select name="status" defaultValue={g.status} aria-label="Goal status" className="rounded-lg border border-zinc-300 px-2 py-1 text-sm">
                    <option value="active">Active</option>
                    <option value="achieved">Achieved</option>
                    <option value="paused">Paused</option>
                    <option value="stopped">Stopped</option>
                  </select>
                  <button type="submit" className="text-sm text-orange-800 underline">Update</button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-zinc-700">No goals yet.</p>
        )}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">Where they train</h2>
          <Link href={`/coach/clients/${id}/equipment`} className={secondaryButton}>Edit</Link>
        </div>
        {environments?.length ? (
          <ul className="mt-3 flex flex-col gap-2 text-sm">
            {environments.map((e) => (
              <li key={e.environment}>
                <span className="font-medium text-zinc-900">{ENV_LABELS[e.environment]}:</span>{" "}
                <span className="text-zinc-800">{(e.equipment as string[]).join(", ") || "no equipment listed"}</span>
                {e.space_notes ? <span className="block text-xs text-zinc-600">{e.space_notes}</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-zinc-700">Not recorded yet.</p>
        )}
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-zinc-900">Measurements and tests</h2>
          <div className="flex gap-2">
            <Link href={`/coach/clients/${id}/measurements`} className={secondaryButton}>History</Link>
            <Link href={`/coach/clients/${id}/measurements/new`} className={primaryButton}>Record</Link>
          </div>
        </div>
        {needsCheck ? <p className="mt-2"><StatusBadge tone="amber">An entry needs checking</StatusBadge></p> : null}
        {latestByType.size ? (
          <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[max-content_1fr]">
            {[...latestByType.values()].map((m) => (
              <div key={m.type_code} className="contents">
                <dt className="font-medium text-zinc-800">{typeName.get(m.type_code) ?? m.type_code}</dt>
                <dd className="text-zinc-900">{formatValue(Number(m.value), m.unit)} <span className="text-zinc-600">({date(m.measured_at)})</span></dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-3 text-sm text-zinc-700">No measurements yet.</p>
        )}
      </section>

      <section className={card}>
        <h2 className="text-lg font-semibold text-zinc-900">Profile</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[max-content_1fr]">
          <dt className="font-medium text-zinc-700">Phone</dt><dd>{client.phone ?? "—"}</dd>
          <dt className="font-medium text-zinc-700">Email</dt><dd>{client.email ?? "—"}</dd>
          <dt className="font-medium text-zinc-700">Emergency contact</dt><dd>{client.emergency_contact_name ? `${client.emergency_contact_name} ${client.emergency_contact_phone ?? ""}` : "—"}</dd>
          <dt className="font-medium text-zinc-700">Training history</dt><dd className="whitespace-pre-line">{client.training_history ?? "—"}</dd>
          <dt className="font-medium text-zinc-700">Schedule</dt><dd className="whitespace-pre-line">{client.schedule_notes ?? "—"}</dd>
          <dt className="font-medium text-zinc-700">Coaching style</dt><dd className="whitespace-pre-line">{client.coaching_style_notes ?? "—"}</dd>
        </dl>
      </section>
    </div>
  );
}
