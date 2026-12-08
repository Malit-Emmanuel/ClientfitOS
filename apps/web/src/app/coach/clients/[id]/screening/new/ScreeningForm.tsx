"use client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FOLLOW_UP_SECTIONS, GENERAL_QUESTIONS, parqOutcome } from "@/lib/parq";
import { uploadClientFile } from "@/components/FilePicker";
import { field, label, primaryButton, secondaryButton } from "@/components/ui";
import { recordScreening } from "@/app/coach/clients/actions";

type YesNo = boolean | undefined;

export function YesNoRow({ text, hint, value, onChange }: { text: string; hint?: string; value: YesNo; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-zinc-100 py-2.5">
      <span className="text-sm text-zinc-900">
        {text}
        {hint ? <span className="block text-xs text-zinc-600">{hint}</span> : null}
      </span>
      <div className="flex shrink-0 gap-2" role="radiogroup" aria-label={text}>
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`min-w-16 rounded-lg border px-3 py-2 text-sm font-semibold ${
              value === v ? (v ? "border-amber-600 bg-amber-100 text-amber-950" : "theme-fixed border-orange-700 bg-orange-700 text-white") : "border-zinc-300 bg-white text-zinc-800"
            }`}
          >
            {v ? "YES" : "NO"}
          </button>
        ))}
      </div>
    </div>
  );
}

const today = () => new Date().toISOString().slice(0, 10);
const SECTIONS = Array.from({ length: FOLLOW_UP_SECTIONS }, (_, i) => `s${i + 1}`);
const GENERAL = Array.from({ length: GENERAL_QUESTIONS }, (_, i) => `q${i + 1}`);

export function ScreeningForm({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [completedOn, setCompletedOn] = useState(today());
  const [general, setGeneral] = useState<Record<string, YesNo>>({});
  const [present, setPresent] = useState<Record<string, YesNo>>({});
  const [anyYes, setAnyYes] = useState<Record<string, YesNo>>({});
  const [restrictions, setRestrictions] = useState("");
  const [override, setOverride] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const generalDone = GENERAL.every((k) => typeof general[k] === "boolean");
  const anyGeneralYes = GENERAL.some((k) => general[k] === true);
  const sectionsDone = SECTIONS.every((k) => typeof present[k] === "boolean" && (present[k] === false || typeof anyYes[k] === "boolean"));
  const followUp = useMemo(
    () => Object.fromEntries(SECTIONS.filter((k) => typeof present[k] === "boolean").map((k) => [k, present[k] === true && anyYes[k] === true])),
    [present, anyYes],
  );
  const clean = (r: Record<string, YesNo>) => Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v === "boolean")) as Record<string, boolean>;
  const outcome = parqOutcome({ general: clean(general), followUp, followUpCompleted: anyGeneralYes && sectionsDone });
  const totalSteps = anyGeneralYes ? 3 : 2;
  const resultStep = anyGeneralYes ? 3 : 2;

  const outcomeText: Record<string, string> = {
    cleared: "Cleared to become more physically active — start slowly and build up gradually.",
    pending: "Not finished: answer every question that applies.",
    refer: "YES on a follow-up question: the client should get further information (qualified health professional or ePARmed-X+) before becoming more active.",
  };

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const formPath = file ? await uploadClientFile(clientId, "screening", file) : null;
      const result = await recordScreening({
        clientId,
        completedOn,
        general: clean(general),
        followUpCompleted: anyGeneralYes && sectionsDone,
        followUp: anyGeneralYes ? followUp : {},
        conditionsPresent: anyGeneralYes ? clean(present) : {},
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
    <div className="flex flex-col gap-5">
      <ol className="flex gap-2 text-xs font-medium" aria-label="Progress">
        {Array.from({ length: totalSteps }, (_, i) => i + 1).map((n) => (
          <li key={n} className={`rounded-full px-3 py-1 ${n === step ? "theme-fixed bg-orange-700 text-white" : n < step ? "bg-orange-100 text-orange-900" : "bg-zinc-100 text-zinc-700"}`}>
            {n === 1 ? "1. Page 1" : n === 2 && anyGeneralYes ? "2. Pages 2–3" : `${n}. Result`}
          </li>
        ))}
      </ol>

      {step === 1 ? (
        <section className="flex flex-col gap-3">
          <div className="max-w-xs">
            <label htmlFor="completedOn" className={label}>Date the client completed the form</label>
            <input id="completedOn" type="date" value={completedOn} max={today()} onChange={(e) => setCompletedOn(e.target.value)} className={field} />
          </div>
          <h2 className="text-base font-semibold text-zinc-900">Page 1 — general health questions</h2>
          <p className="text-sm text-zinc-700">Copy the YES or NO the client ticked for each question on page 1 of the paper form.</p>
          <div>
            {GENERAL.map((k, i) => (
              <YesNoRow key={k} text={`Page 1 · Question ${i + 1}`} value={general[k]} onChange={(v) => setGeneral((g) => ({ ...g, [k]: v }))} />
            ))}
          </div>
          <button type="button" disabled={!generalDone} onClick={() => setStep(2)} className={`${primaryButton} self-start`}>
            {generalDone ? (anyGeneralYes ? "Next: follow-up pages" : "Next: result") : "Answer all 7 to continue"}
          </button>
        </section>
      ) : null}

      {step === 2 && anyGeneralYes ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-base font-semibold text-zinc-900">Pages 2–3 — follow-up sections</h2>
          <p className="text-sm text-zinc-700">For each numbered section, first record whether the condition applies. Only if it does, record whether the client ticked YES to any of that section&apos;s questions.</p>
          {SECTIONS.map((k, i) => (
            <div key={k} className="rounded-lg border border-zinc-200 bg-white px-3">
              <YesNoRow text={`Pages 2–3 · Section ${i + 1}: did they answer YES to the section question?`} value={present[k]} onChange={(v) => setPresent((p) => ({ ...p, [k]: v }))} />
              {present[k] ? (
                <YesNoRow text={`Section ${i + 1}: any YES to ${i + 1}a, ${i + 1}b, ${i + 1}c…?`} value={anyYes[k]} onChange={(v) => setAnyYes((a) => ({ ...a, [k]: v }))} />
              ) : null}
            </div>
          ))}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(1)} className={secondaryButton}>Back</button>
            <button type="button" disabled={!sectionsDone} onClick={() => setStep(3)} className={primaryButton}>{sectionsDone ? "Next: result" : "Answer every section to continue"}</button>
          </div>
        </section>
      ) : null}

      {step === resultStep ? (
        <section className="flex flex-col gap-4">
          <div className={`rounded-xl border p-4 text-sm ${outcome === "cleared" ? "border-emerald-300 bg-emerald-50" : outcome === "refer" ? "border-red-300 bg-red-50" : "border-amber-300 bg-amber-50"}`}>
            <p className="font-semibold">Result: {outcome}</p>
            <p>{outcomeText[outcome]}</p>
          </div>
          <div>
            <label htmlFor="restrictions" className={label}>Restrictions to respect in training (plain words, optional)</label>
            <textarea id="restrictions" rows={2} maxLength={1000} value={restrictions} onChange={(e) => setRestrictions(e.target.value)} placeholder="e.g. no overhead pressing; avoid high-impact jumping" className={field} />
            <p className="mt-1 text-xs text-zinc-600">Describe what to avoid or adjust — not diagnoses or medicines.</p>
          </div>
          {outcome === "cleared" ? (
            <div className="flex flex-col gap-2">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} className="h-5 w-5 accent-orange-700" />
                Mark as &ldquo;cleared with restrictions&rdquo; instead
              </label>
              {override ? <input aria-label="Reason" value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="Why (e.g. clinician advised limits)" maxLength={500} className={field} /> : null}
            </div>
          ) : null}
          <div>
            <label htmlFor="scan" className={label}>Photo of the signed PAR-Q+ (JPG, PNG, WebP or PDF, up to 10 MB)</label>
            <input id="scan" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
          </div>
          {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(step - 1)} className={secondaryButton}>Back</button>
            <button type="button" disabled={busy} onClick={submit} className={primaryButton}>{busy ? "Saving…" : "Save PAR-Q+"}</button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
