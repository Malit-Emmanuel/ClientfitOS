import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { emptyContent, type QuestionnaireContent } from "@/lib/questionnaire";
import { StatusBadge } from "@/components/StatusBadge";
import { card, secondaryButton } from "@/components/ui";
import { deleteQuestionnaireDraft, disableQuestionnaire, retireQuestionnaire } from "../../questionnaire-actions";
import { QuestionnaireEditor } from "./QuestionnaireEditor";
import { EnableForm } from "./EnableForm";

export default async function QuestionnaireVersionPage({ params }: { params: Promise<{ qid: string }> }) {
  const coach = await requireCoach();
  if (coach.role !== "owner") redirect("/coach");
  const { qid } = await params;
  const supabase = await createClient();
  const { data: v } = await supabase.from("questionnaire_versions").select("*").eq("id", qid).maybeSingle();
  if (!v) notFound();
  const stored = v.content as Partial<QuestionnaireContent>;
  const content: QuestionnaireContent = { ...emptyContent(), ...stored };

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <Link href="/coach/settings/questionnaires" className="text-sm text-orange-800 underline">← Digital PAR-Q+</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="display text-4xl text-zinc-950 lg:text-5xl">{v.instrument} · {v.version_label}</h1>
        <div className="flex gap-2">
          <StatusBadge tone={v.status === "locked" ? "green" : v.status === "draft" ? "amber" : "grey"}>{v.status}</StatusBadge>
          {v.enabled ? <StatusBadge tone="green">in use</StatusBadge> : <StatusBadge tone="grey">off</StatusBadge>}
        </div>
      </div>

      {v.status === "draft" ? (
        <>
          <p className="text-sm text-zinc-700">
            Copy each question exactly as printed on your official form, including numbering words like &ldquo;Do you…&rdquo;. Save as you go. When every
            question has been checked word for word, lock the version.
          </p>
          <QuestionnaireEditor id={v.id} versionLabel={v.version_label} sourceNote={v.source_note ?? ""} content={content} />
          <form action={deleteQuestionnaireDraft}>
            <input type="hidden" name="id" value={v.id} />
            <button type="submit" className="text-sm text-red-800 underline">Delete this draft</button>
          </form>
        </>
      ) : (
        <>
          <section className={card}>
            <h2 className="display text-xl text-zinc-950 lg:text-2xl">Locked wording</h2>
            <p className="text-xs text-zinc-600">Locked {v.locked_at ? new Date(v.locked_at).toLocaleString("en-GB") : ""} · {v.source_note ?? "no source note"}</p>
            <ol className="mt-3 list-decimal pl-5 text-sm text-zinc-900">
              {content.general.map((q) => <li key={q.id} className="py-0.5">{q.text}</li>)}
            </ol>
            <div className="mt-3 flex flex-col gap-2 text-sm">
              {content.sections.map((s) => (
                <div key={s.id}>
                  <p className="font-medium">{s.id.slice(1)}. {s.condition}</p>
                  <ul className="pl-5 text-zinc-800">{s.questions.map((q) => <li key={q.id}>{q.id.slice(1)}. {q.text}</li>)}</ul>
                </div>
              ))}
            </div>
          </section>
          {v.status === "locked" ? (
            v.enabled ? (
              <section className={card}>
                <p className="text-sm text-zinc-800">In use. Permission on record: {v.permission_reference}</p>
                <form action={disableQuestionnaire} className="mt-3">
                  <input type="hidden" name="id" value={v.id} />
                  <button type="submit" className={secondaryButton}>Switch off</button>
                </form>
              </section>
            ) : (
              <EnableForm id={v.id} permission={v.permission_reference ?? ""} />
            )
          ) : null}
          {v.status === "locked" ? (
            <form action={retireQuestionnaire}>
              <input type="hidden" name="id" value={v.id} />
              <button type="submit" className="text-sm text-zinc-700 underline">Retire this version (e.g. when a new PAR-Q+ year is released)</button>
            </form>
          ) : null}
        </>
      )}
    </div>
  );
}
