"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FOLLOW_UP_SECTIONS, GENERAL_QUESTIONS, parqOutcome } from "@/lib/parq";
import { uploadClientFile } from "@/components/FilePicker";
import { field, label, primaryButton } from "@/components/ui";
import { recordScreening } from "../../../actions";

type YesNo = boolean | undefined;

function YesNoRow({ name, text, value, onChange }: { name: string; text: string; value: YesNo; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-zinc-100 py-2">
      <span className="text-sm text-zinc-900">{text}</span>
      <div className="flex gap-2" role="radiogroup" aria-label={text}>
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`min-w-14 rounded-lg border px-3 py-1.5 text-sm font-medium ${
              value === v ? (v ? "border-amber-600 bg-amber-100 text-amber-950" : "border-emerald-700 bg-emerald-700 text-white") : "border-zinc-300 text-zinc-800"
            }`}
            name={name}
          >
            {v ? "YES" : "NO"}
          </button>
        ))}
      </div>
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

export function ScreeningForm({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [completedOn, setCompletedOn] = useState(today());
  const [general, setGeneral] = useState<Record<string, YesNo>>({});
  const [followUpCompleted, setFollowUpCompleted] = useState(false);
  const [followUp, setFollowUp] = useState<Record<string, YesNo>>({});
  const [restrictions, setRestrictions] = useState("");
  const [override, setOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const clean = (r: Record<string, YesNo>) => Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v === "boolean")) as Record<string, boolean>;
  const anyGeneralYes = Object.values(general).some((v) => v === true);
  const outcome = useMemo(() => parqOutcome({ general: clean(general), followUp: clean(followUp), followUpCompleted }), [general, followUp, followUpCompleted]);

  const outcomeText: Record<string, string> = {
    cleared: "Cleared to become more physically active (start slowly and build up gradually).",
    pending: anyGeneralYes ? "YES on page 1: complete the follow-up questions on pages 2–3." : "Answer all 7 general questions.",
    refer: "YES on a follow-up question: the client should seek further information (qualified health professional or ePARmed-X+) before becoming more active.",
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (Object.values(clean(general)).length < GENERAL_QUESTIONS) {
      setError("Answer all 7 general questions.");
      return;
    }
    setBusy(true);
    try {
      const formPath = file ? await uploadClientFile(clientId, "screening", file) : null;
      const result = await recordScreening({
        clientId,
        completedOn,
        general: clean(general),
        followUpCompleted: anyGeneralYes ? followUpCompleted : false,
        followUp: anyGeneralYes ? clean(followUp) : {},
        restrictions: restrictions || null,
        overrideToRestricted: override,
        overrideReason: overrideReason || null,
        formPath,
      });
      if (result.error) throw new Error(result.error);
      router.push(`/coach/clients/${clientId}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="max-w-xs">
        <label htmlFor="completedOn" className={label}>Date the client completed the form</label>
        <input id="completedOn" type="date" value={completedOn} max={today()} onChange={(e) => setCompletedOn(e.target.value)} className={field} />
      </div>

      <fieldset>
        <legend className="text-base font-semibold text-zinc-900">Page 1 — general health questions</legend>
        {Array.from({ length: GENERAL_QUESTIONS }, (_, i) => `q${i + 1}`).map((k, i) => (
          <YesNoRow key={k} name={k} text={`Question ${i + 1}`} value={general[k]} onChange={(v) => setGeneral((g) => ({ ...g, [k]: v }))} />
        ))}
      </fieldset>

      {anyGeneralYes ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-base font-semibold text-zinc-900">Pages 2–3 — follow-up questions</legend>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={followUpCompleted} onChange={(e) => setFollowUpCompleted(e.target.checked)} className="h-5 w-5 accent-emerald-700" />
            The client completed the follow-up questions
          </label>
          {followUpCompleted ? (
            <div>
              <p className="text-sm text-zinc-600">For each numbered section, choose YES if the client answered YES to any of its questions.</p>
              {Array.from({ length: FOLLOW_UP_SECTIONS }, (_, i) => `s${i + 1}`).map((k, i) => (
                <YesNoRow key={k} name={k} text={`Section ${i + 1}`} value={followUp[k]} onChange={(v) => setFollowUp((f) => ({ ...f, [k]: v }))} />
              ))}
            </div>
          ) : null}
        </fieldset>
      ) : null}

      <div className={`rounded-xl border p-4 text-sm ${outcome === "cleared" ? "border-emerald-300 bg-emerald-50" : outcome === "refer" ? "border-red-300 bg-red-50" : "border-amber-300 bg-amber-50"}`}>
        <p className="font-semibold">Result: {outcome}</p>
        <p>{outcomeText[outcome]}</p>
      </div>

      <div>
        <label htmlFor="restrictions" className={label}>Restrictions to respect in training (plain words, optional)</label>
        <textarea id="restrictions" rows={2} maxLength={1000} value={restrictions} onChange={(e) => setRestrictions(e.target.value)} placeholder="e.g. no overhead pressing until cleared; avoid high-impact jumping" className={field} />
        <p className="mt-1 text-xs text-zinc-600">Describe what to avoid or adjust — not diagnoses or medicines.</p>
      </div>

      {outcome === "cleared" ? (
        <div className="flex flex-col gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} className="h-5 w-5 accent-emerald-700" />
            Mark as &ldquo;cleared with restrictions&rdquo; instead
          </label>
          {override ? (
            <input aria-label="Reason" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Why (e.g. clinician advised limits)" maxLength={500} className={field} />
          ) : null}
        </div>
      ) : null}

      <div>
        <label htmlFor="scan" className={label}>Photo or scan of the signed PAR-Q+ (JPG, PNG, WebP or PDF, up to 10 MB)</label>
        <input id="scan" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
      </div>

      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      <button type="submit" disabled={busy} className={`${primaryButton} self-start`}>{busy ? "Saving…" : "Save PAR-Q+"}</button>
    </form>
  );
}
