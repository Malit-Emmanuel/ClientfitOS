"use client";
import { useActionState } from "react";
import type { QuestionnaireContent } from "@/lib/questionnaire";
import { saveQuestionnaireDraft } from "@/app/coach/settings/questionnaire-actions";
import { field, label, primaryButton, secondaryButton } from "@/components/ui";

export function QuestionnaireEditor({ id, versionLabel, sourceNote, content }: { id: string; versionLabel: string; sourceNote: string; content: QuestionnaireContent }) {
  const [state, action, pending] = useActionState(saveQuestionnaireDraft, undefined);
  const section = (n: number) => content.sections.find((s) => s.id === `s${n}`);
  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="version_label" className={label}>Version</label>
          <input id="version_label" name="version_label" defaultValue={versionLabel} className={field} />
        </div>
        <div>
          <label htmlFor="source_note" className={label}>Source of the wording</label>
          <input id="source_note" name="source_note" defaultValue={sourceNote} className={field} />
        </div>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="text-base font-semibold text-zinc-900">Page 1 — the 7 general health questions</legend>
        {content.general.map((q, i) => (
          <div key={q.id}>
            <label htmlFor={q.id} className={label}>Question {i + 1}</label>
            <textarea id={q.id} name={q.id} rows={2} defaultValue={q.text} className={field} />
          </div>
        ))}
        <div>
          <label htmlFor="conditionsPrompt" className={label}>The line asking the client to list conditions and medications (shown, not stored)</label>
          <input id="conditionsPrompt" name="conditionsPrompt" defaultValue={content.conditionsPrompt} className={field} />
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-4">
        <legend className="text-base font-semibold text-zinc-900">Pages 2–3 — follow-up sections</legend>
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <div key={n} className="rounded-lg border border-zinc-200 p-3">
            <label htmlFor={`s${n}_condition`} className={label}>Section {n} — condition question</label>
            <textarea id={`s${n}_condition`} name={`s${n}_condition`} rows={2} defaultValue={section(n)?.condition ?? ""} className={field} />
            <label htmlFor={`s${n}_questions`} className={`${label} mt-2`}>Section {n} — follow-up questions, one per line ({n}a, {n}b, …)</label>
            <textarea id={`s${n}_questions`} name={`s${n}_questions`} rows={4} defaultValue={(section(n)?.questions ?? []).map((q) => q.text).join("\n")} className={field} />
          </div>
        ))}
      </fieldset>
      <fieldset className="flex flex-col gap-3">
        <legend className="text-base font-semibold text-zinc-900">Page 4 — declaration and recommendations</legend>
        <div>
          <label htmlFor="declaration" className={label}>Participant declaration</label>
          <textarea id="declaration" name="declaration" rows={4} defaultValue={content.declaration} className={field} />
        </div>
        {(["resultCleared", "resultFollowUp", "resultRefer"] as const).map((k) => (
          <div key={k}>
            <label htmlFor={k} className={label}>{k === "resultCleared" ? "Recommendation when all answers are NO" : k === "resultFollowUp" ? "Instruction when page 1 has a YES" : "Recommendation when a follow-up answer is YES"}</label>
            <textarea id={k} name={k} rows={3} defaultValue={content[k]} className={field} />
          </div>
        ))}
      </fieldset>
      {state?.error ? (
        <div role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          <p>{state.error}</p>
          {state.problems?.length ? <ul className="mt-1 list-disc pl-5">{state.problems.map((p) => <li key={p}>{p}</li>)}</ul> : null}
        </div>
      ) : null}
      {state?.saved ? <p role="status" className="text-sm text-emerald-800">Draft saved.</p> : null}
      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-zinc-200 bg-white py-3">
        <button type="submit" name="intent" value="save" disabled={pending} className={secondaryButton}>Save draft</button>
        <button type="submit" name="intent" value="lock" disabled={pending} className={primaryButton}>Checked word for word — lock it</button>
      </div>
    </form>
  );
}
