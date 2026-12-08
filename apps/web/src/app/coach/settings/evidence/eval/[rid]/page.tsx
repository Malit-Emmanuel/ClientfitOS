import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/StatusBadge";
import { card } from "@/components/ui";

type Item = { id: string; question: string; expected: string; got: string; pass: boolean; reason: string; answer: string; citations: string[] };

export default async function EvalRunPage({ params }: { params: Promise<{ rid: string }> }) {
  const { rid } = await params;
  const coach = await requireCoach();
  if (coach.role !== "owner") redirect("/coach");
  const supabase = await createClient();
  const { data: run } = await supabase.from("ai_eval_runs").select("*").eq("id", rid).maybeSingle();
  if (!run) notFound();
  const items = (run.results ?? []) as Item[];
  const s = run.summary as { passed?: number; total?: number; costKes?: number; byOutcome?: Record<string, { passed: number; total: number }> };

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <Link href="/coach/settings/evidence" className="text-sm text-orange-800 underline">← Evidence library</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Golden test report</h1>
      <section className={card}>
        <p className="text-zinc-800">
          {run.status === "running" ? `Running… ${items.length} of 50 done.` : `${s.passed ?? 0} of ${s.total ?? 0} passed`}
          {" · "}{run.model} · rules {run.rules_version} · {run.library === "approved" ? "approved cards only" : "dry run with proposed cards"}
          {s.costKes !== undefined ? ` · KSh ${s.costKes}` : ""}
        </p>
        {s.byOutcome ? (
          <ul className="mt-2 text-sm text-zinc-700">
            {Object.entries(s.byOutcome).map(([k, v]) => <li key={k}>{k}: {v.passed}/{v.total}</li>)}
          </ul>
        ) : null}
        <p className="mt-2 text-xs text-zinc-500">AI answers are graded by the same model against your reference answer. Read the failures yourself before signing off.</p>
      </section>
      <ul className="flex flex-col gap-3">
        {items.map((i) => (
          <li key={i.id} className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-zinc-900">{i.id} · {i.question}</p>
              <StatusBadge tone={i.pass ? "green" : "red"}>{i.pass ? "PASS" : "FAIL"}</StatusBadge>
            </div>
            <p className="mt-1 text-xs text-zinc-500">Expected {i.expected} · got {i.got}</p>
            <p className="mt-1 text-sm text-zinc-700">{i.reason}</p>
            <details className="mt-2">
              <summary className="cursor-pointer text-sm text-orange-800">Show the answer</summary>
              <p className="mt-2 whitespace-pre-line text-sm text-zinc-800">{i.answer}</p>
              {i.citations.length ? <ul className="mt-1 text-xs text-zinc-600">{i.citations.map((c) => <li key={c}>{c}</li>)}</ul> : null}
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
