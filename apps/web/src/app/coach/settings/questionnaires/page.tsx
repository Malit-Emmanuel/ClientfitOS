import Link from "next/link";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/StatusBadge";
import { card, field, label, primaryButton } from "@/components/ui";
import { createQuestionnaireDraft } from "../questionnaire-actions";

export default async function QuestionnairesPage() {
  const coach = await requireCoach();
  if (coach.role !== "owner") redirect("/coach");
  const supabase = await createClient();
  const { data: versions } = await supabase
    .from("questionnaire_versions")
    .select("id, instrument, version_label, status, enabled, locked_at, created_at")
    .order("created_at", { ascending: false });

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Digital PAR-Q+</h1>
      <Link href="/coach/settings/evidence" className="text-sm text-orange-800 underline">Evidence library for the AI →</Link>
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-semibold">Switched off until permission is recorded</p>
        <p className="mt-1">
          The PAR-Q+ is licensed CC BY-NC-ND 4.0 (non-commercial, no changes). Load the official wording from your copy, check it word for word, then
          lock it. A locked version can never be edited. It can only be switched on once you record written permission from the PAR-Q+ Collaboration
          for use in ClientFit OS. Until then, record PAR-Q+ answers from the paper form.
        </p>
      </div>
      <section className={card}>
        <h2 className="display text-xl text-zinc-950 lg:text-2xl">Start a new version</h2>
        <form action={createQuestionnaireDraft} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="version_label" className={label}>Version</label>
            <input id="version_label" name="version_label" defaultValue="2025 PAR-Q+" className={field} />
          </div>
          <div>
            <label htmlFor="source_note" className={label}>Source of the wording</label>
            <input id="source_note" name="source_note" placeholder="e.g. official PDF dated 01-11-2024" className={field} />
          </div>
          <button type="submit" className={primaryButton}>Create draft</button>
        </form>
      </section>
      {versions?.length ? (
        <ul className={`${card} divide-y divide-zinc-100 p-0`}>
          {versions.map((v) => (
            <li key={v.id}>
              <Link href={`/coach/settings/questionnaires/${v.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-zinc-50">
                <span className="font-medium text-zinc-900">{v.instrument} · {v.version_label}</span>
                <span className="flex gap-2">
                  <StatusBadge tone={v.status === "locked" ? "green" : v.status === "draft" ? "amber" : "grey"}>{v.status}</StatusBadge>
                  {v.enabled ? <StatusBadge tone="green">in use</StatusBadge> : <StatusBadge tone="grey">off</StatusBadge>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
