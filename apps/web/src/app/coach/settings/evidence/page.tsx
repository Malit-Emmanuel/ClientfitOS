import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/StatusBadge";
import { card, primaryButton, secondaryButton } from "@/components/ui";
import Link from "next/link";
import { reviewChunk, reviewSource } from "../evidence-actions";
import { EvalForm } from "./EvalForm";

const tone = (s: string) => (s === "approved" ? "green" : s === "retired" ? "grey" : "amber") as "green" | "grey" | "amber";

export default async function EvidencePage() {
  const coach = await requireCoach();
  if (coach.role !== "owner") redirect("/coach");
  const supabase = await createClient();
  const { data: sources } = await supabase
    .from("evidence_sources")
    .select("id, title, publisher, version, url, licence_notes, ai_use_allowed, status, review_date, evidence_chunks(id, title, section_ref, content, status)")
    .order("created_at");
  const { data: runs } = await supabase
    .from("ai_eval_runs")
    .select("id, status, model, library, summary, created_at")
    .order("created_at", { ascending: false })
    .limit(5);

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Evidence library</h1>
      <p className="text-sm text-zinc-700">
        The AI can only answer from cards you approve, from a source you approve and allow for AI use. No approved source means no AI answer.
        Read each card against the original document before you approve it.
      </p>
      <section className={card}>
        <h2 className="display text-xl text-zinc-950 lg:text-2xl">Golden test (50 questions)</h2>
        <p className="mt-1 text-sm text-zinc-700">Runs your 50 questions through the full AI path and grades each one against your answer. Run it before switching the AI on, and after any change of model or evidence.</p>
        <EvalForm />
        {runs?.length ? (
          <ul className="mt-3 divide-y divide-zinc-100 text-sm">
            {runs.map((r) => {
              const sum = r.summary as { passed?: number; total?: number };
              return (
                <li key={r.id} className="flex items-center justify-between py-2">
                  <Link href={`/coach/settings/evidence/eval/${r.id}`} className="text-orange-800 underline">
                    {new Date(r.created_at).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })} · {r.model}
                  </Link>
                  <StatusBadge tone={r.status === "running" ? "amber" : r.status === "failed" ? "red" : "green"}>
                    {r.status === "finished" ? `${sum.passed}/${sum.total} passed` : r.status}
                  </StatusBadge>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>
      {(sources ?? []).map((s) => {
        const chunks = (s.evidence_chunks ?? []) as { id: string; title: string | null; section_ref: string | null; content: string; status: string }[];
        const approvedCount = chunks.filter((c) => c.status === "approved").length;
        return (
          <section key={s.id} className={card}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="display text-xl text-zinc-950 lg:text-2xl">{s.title}</h2>
                <p className="text-sm text-zinc-600">
                  {s.publisher} · {s.version} ·{" "}
                  {s.url ? <a href={s.url} target="_blank" rel="noreferrer" className="text-orange-800 underline">open original</a> : null}
                </p>
              </div>
              <span className="flex gap-2">
                <StatusBadge tone={tone(s.status)}>{s.status}</StatusBadge>
                <StatusBadge tone={s.ai_use_allowed ? "green" : "grey"}>{s.ai_use_allowed ? "AI may use" : "AI off"}</StatusBadge>
              </span>
            </div>
            {s.licence_notes ? <p className="mt-2 rounded-lg bg-zinc-50 p-3 text-sm text-zinc-700">{s.licence_notes}</p> : null}
            <form action={reviewSource} className="mt-3 flex flex-wrap items-center gap-3">
              <input type="hidden" name="id" value={s.id} />
              <label className="flex items-center gap-2 text-sm text-zinc-800">
                <input type="checkbox" name="ai_use_allowed" defaultChecked={s.ai_use_allowed} className="h-4 w-4 accent-orange-700" />
                I&apos;ve checked the licence; the AI may use this source
              </label>
              <button name="decision" value="approve" className={primaryButton}>Approve source</button>
              {s.status !== "proposed" ? <button name="decision" value="reset" className={secondaryButton}>Back to proposed</button> : null}
            </form>
            <p className="mt-4 text-sm font-medium text-zinc-800">{approvedCount} of {chunks.length} cards approved</p>
            <ul className="mt-2 flex flex-col gap-3">
              {chunks.map((c) => (
                <li key={c.id} className="rounded-lg border border-zinc-200 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-zinc-900">{c.title ?? c.section_ref}</p>
                    <StatusBadge tone={tone(c.status)}>{c.status}</StatusBadge>
                  </div>
                  <p className="text-xs text-zinc-500">{c.section_ref}</p>
                  <p className="mt-1 text-sm text-zinc-800">{c.content}</p>
                  <form action={reviewChunk} className="mt-2 flex gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    {c.status !== "approved" ? <button name="decision" value="approved" className="theme-fixed rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white">Approve</button> : null}
                    {c.status !== "retired" ? <button name="decision" value="retired" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-800">Retire</button> : null}
                    {c.status !== "proposed" ? <button name="decision" value="proposed" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-800">Undo</button> : null}
                  </form>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
