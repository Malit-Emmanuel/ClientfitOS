import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/StatusBadge";
import { card, field } from "@/components/ui";
import { reviewAi } from "@/app/coach/clients/ai-actions";
import { AskForm } from "./AskForm";

const STATUS_TEXT: Record<string, { tone: "green" | "amber" | "red" | "grey"; text: string }> = {
  draft: { tone: "green", text: "AI draft with sources" },
  safety_response: { tone: "red", text: "Safety rule answered (no AI)" },
  no_evidence: { tone: "grey", text: "No approved source" },
  blocked_output: { tone: "red", text: "AI draft held back" },
  budget_reached: { tone: "amber", text: "Budget reached" },
};

type Rec = {
  id: string; question: string | null; content: { status: string; text: string; edited_text?: string };
  citations: { id: string; label: string }[]; safety: { pre?: { reasons?: string[] } };
  review_status: string; model_version: string | null; usage: { costKes?: number }; created_at: string;
};

export default async function ClientAiPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireCoach();
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("id, preferred_name, preferred_language").eq("id", id).maybeSingle();
  if (!client) notFound();
  const { data } = await supabase
    .from("recommendations")
    .select("id, question, content, citations, safety, review_status, model_version, usage, created_at")
    .eq("client_id", id)
    .eq("kind", "coach_question")
    .order("created_at", { ascending: false })
    .limit(30);
  const recs = (data ?? []) as Rec[];

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <div>
        <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
        <h1 className="mt-1 display text-4xl text-zinc-950 lg:text-5xl">AI assistant</h1>
        <p className="text-sm text-zinc-700">
          Answers come only from evidence you have approved, and every answer is a draft for you to check.
          Safety questions (chest pain, fainting, medicine, pregnancy and others) get a fixed, reviewed reply instead of the AI.
          Don&apos;t type names, conditions or medicines into the question.
        </p>
      </div>
      <section className={card}><AskForm clientId={id} defaultLanguage={client.preferred_language} /></section>
      {recs.map((r) => {
        const s = STATUS_TEXT[r.content.status] ?? { tone: "grey" as const, text: r.content.status };
        return (
          <article key={r.id} className={card}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-zinc-900">{r.question}</p>
              <span className="flex gap-2">
                <StatusBadge tone={s.tone}>{s.text}</StatusBadge>
                <StatusBadge tone={r.review_status === "pending" ? "amber" : r.review_status === "rejected" ? "grey" : "green"}>{r.review_status}</StatusBadge>
              </span>
            </div>
            <p className="mt-2 whitespace-pre-line text-zinc-800">{r.content.edited_text ?? r.content.text}</p>
            {r.citations.length ? (
              <ul className="mt-2 text-xs text-zinc-600">{r.citations.map((c) => <li key={c.id}>{c.label}</li>)}</ul>
            ) : null}
            {r.safety.pre?.reasons?.length ? <p className="mt-1 text-xs text-zinc-500">Rules: {r.safety.pre.reasons.join(", ")}</p> : null}
            <p className="mt-1 text-xs text-zinc-500">
              {new Date(r.created_at).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })}
              {r.model_version ? ` · ${r.model_version}` : ""}{r.usage?.costKes ? ` · KSh ${r.usage.costKes}` : ""}
            </p>
            {r.review_status === "pending" ? (
              <form action={reviewAi} className="mt-3 flex flex-col gap-2">
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="client_id" value={id} />
                <details>
                  <summary className="cursor-pointer text-sm text-orange-800">Edit before approving</summary>
                  <textarea name="text" rows={4} defaultValue={r.content.text} className={`${field} mt-2`} />
                  <button name="decision" value="edited" className="theme-fixed mt-2 rounded-lg bg-zinc-950 px-3 py-1.5 text-sm font-semibold text-white">Save edit and approve</button>
                </details>
                <div className="flex gap-2">
                  <button name="decision" value="approved" className="theme-fixed rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white">Approve</button>
                  <button name="decision" value="rejected" className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-800">Reject</button>
                </div>
              </form>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
