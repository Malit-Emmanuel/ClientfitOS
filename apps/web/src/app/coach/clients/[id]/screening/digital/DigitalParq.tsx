"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { digitalOutcome, type QuestionnaireContent } from "@/lib/questionnaire";
import { uploadClientFile } from "@/components/FilePicker";
import { SignaturePad } from "@/components/SignaturePad";
import { YesNoRow } from "../new/ScreeningForm";
import { recordDigitalScreening } from "@/app/coach/clients/actions";
import { field, label, primaryButton, secondaryButton } from "@/components/ui";

type YesNo = boolean | undefined;
const clean = (r: Record<string, YesNo>) => Object.fromEntries(Object.entries(r).filter(([, v]) => typeof v === "boolean")) as Record<string, boolean>;

export function DigitalParq({ clientId, versionId, clientName, content }: { clientId: string; versionId: string; clientName: string; content: QuestionnaireContent }) {
  const router = useRouter();
  const [page, setPage] = useState<"general" | "followup" | "declaration">("general");
  const [general, setGeneral] = useState<Record<string, YesNo>>({});
  const [present, setPresent] = useState<Record<string, YesNo>>({});
  const [items, setItems] = useState<Record<string, YesNo>>({});
  const [signature, setSignature] = useState<Blob | null>(null);
  const [typedName, setTypedName] = useState(clientName);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const result = digitalOutcome(content, { general: clean(general), conditionsPresent: clean(present), items: clean(items) });
  const generalDone = content.general.every((q) => typeof general[q.id] === "boolean");
  const anyYes = content.general.some((q) => general[q.id] === true);

  async function submit() {
    setError(null);
    if (!signature) return setError("Please sign in the box.");
    if (!result.complete) return setError("Some questions are still unanswered.");
    setBusy(true);
    try {
      const file = new File([signature], "signature.png", { type: "image/png" });
      const signaturePath = await uploadClientFile(clientId, "screening", file);
      const r = await recordDigitalScreening({ clientId, versionId, general: clean(general), conditionsPresent: clean(present), items: clean(items), signaturePath, signedName: typedName });
      if (r.error) throw new Error(r.error);
      router.push(`/coach/clients/${clientId}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {page === "general" ? (
        <section>
          {content.general.map((q, i) => <YesNoRow key={q.id} text={`${i + 1}. ${q.text}`} value={general[q.id]} onChange={(v) => setGeneral((g) => ({ ...g, [q.id]: v }))} />)}
          {content.conditionsPrompt && anyYes ? (
            <p className="mt-3 rounded-lg bg-zinc-100 p-3 text-sm text-zinc-800">
              {content.conditionsPrompt}
              <span className="mt-1 block text-xs text-zinc-700">Tell your coach in person. ClientFit OS does not store the names of conditions or medicines.</span>
            </p>
          ) : null}
          <button type="button" disabled={!generalDone} onClick={() => setPage(anyYes ? "followup" : "declaration")} className={`${primaryButton} mt-4`}>
            {anyYes ? "Next" : "Next: declaration"}
          </button>
          {anyYes && content.resultFollowUp ? <p className="mt-2 text-sm text-zinc-700">{content.resultFollowUp}</p> : null}
        </section>
      ) : null}

      {page === "followup" ? (
        <section className="flex flex-col gap-3">
          {content.sections.map((s) => (
            <div key={s.id} className="rounded-lg border border-zinc-200 bg-white px-3">
              <YesNoRow text={`${s.id.slice(1)}. ${s.condition}`} value={present[s.id]} onChange={(v) => setPresent((p) => ({ ...p, [s.id]: v }))} />
              {present[s.id] ? s.questions.map((q) => (
                <div key={q.id} className="pl-4">
                  <YesNoRow text={`${q.id.slice(1)}. ${q.text}`} value={items[q.id]} onChange={(v) => setItems((x) => ({ ...x, [q.id]: v }))} />
                </div>
              )) : null}
            </div>
          ))}
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage("general")} className={secondaryButton}>Back</button>
            <button type="button" disabled={!result.complete} onClick={() => setPage("declaration")} className={primaryButton}>Next: declaration</button>
          </div>
        </section>
      ) : null}

      {page === "declaration" ? (
        <section className="flex flex-col gap-4">
          <div className={`rounded-xl border p-4 text-sm ${result.outcome === "cleared" ? "border-emerald-300 bg-emerald-50" : "border-red-300 bg-red-50"}`}>
            <p className="whitespace-pre-line">{result.outcome === "cleared" ? content.resultCleared : content.resultRefer}</p>
          </div>
          <p className="whitespace-pre-line text-sm text-zinc-900">{content.declaration}</p>
          <div>
            <label htmlFor="typed_name" className={label}>Name</label>
            <input id="typed_name" value={typedName} onChange={(e) => setTypedName(e.target.value)} className={field} />
          </div>
          <SignaturePad onChange={setSignature} />
          {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
          <div className="flex gap-2">
            <button type="button" onClick={() => setPage(anyYes ? "followup" : "general")} className={secondaryButton}>Back</button>
            <button type="button" disabled={busy} onClick={submit} className={primaryButton}>{busy ? "Saving…" : "Sign and submit"}</button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
