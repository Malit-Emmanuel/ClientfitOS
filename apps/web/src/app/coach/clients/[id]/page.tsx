import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ageFrom, getReadiness } from "@/lib/clients";
import { PURPOSE_TEXT, type Purpose } from "@/lib/consent";
import { StatusBadge, screeningBadge } from "@/components/StatusBadge";
import { card, primaryButton, secondaryButton } from "@/components/ui";
import { withdrawConsent } from "../actions";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();

  const [readiness, { data: consents }, { data: screenings }] = await Promise.all([
    getReadiness(id),
    supabase.from("consent_records").select("id, purpose, notice_version, language, method, granted_at, withdrawn_at, evidence_path").eq("client_id", id).order("granted_at", { ascending: false }),
    supabase.from("screenings").select("id, instrument_version, outcome, restrictions, screened_at, valid_until, outcome_overridden, override_reason, form_path").eq("client_id", id).order("screened_at", { ascending: false }),
  ]);
  const date = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/coach/clients" className="text-sm text-emerald-800 underline">← Clients</Link>
          <h1 className="mt-1 text-2xl font-bold text-zinc-900">{client.preferred_name}</h1>
          <p className="text-sm text-zinc-600">
            {client.full_name ? `${client.full_name} · ` : ""}{ageFrom(client.date_of_birth)} yrs · {client.preferred_language === "sw" ? "Kiswahili" : "English"}
          </p>
        </div>
        {readiness.readyToTrain ? (
          <StatusBadge tone="green">Ready to train</StatusBadge>
        ) : (
          <StatusBadge tone="amber">Not ready to train yet</StatusBadge>
        )}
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
