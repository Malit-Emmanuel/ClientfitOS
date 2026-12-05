"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { OPTIONAL_PURPOSES, PURPOSE_TEXT, REQUIRED_PURPOSES, type Lang, type Purpose } from "@/lib/consent";
import { uploadClientFile } from "@/components/FilePicker";
import { field, label, primaryButton } from "@/components/ui";
import { recordConsent } from "../../../actions";

export function ConsentForm({ clientId, defaultLanguage }: { clientId: string; defaultLanguage: Lang }) {
  const router = useRouter();
  const [language, setLanguage] = useState<Lang>(defaultLanguage);
  const [method, setMethod] = useState<"in_person_paper" | "in_person_digital">("in_person_paper");
  const [picked, setPicked] = useState<Set<Purpose>>(new Set());
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (p: Purpose) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    if (picked.size === 0) {
      setError("Tick at least one item the client agreed to.");
      return;
    }
    setBusy(true);
    try {
      const evidencePath = file ? await uploadClientFile(clientId, "consent", file) : null;
      const result = await recordConsent({ clientId, language, method, purposes: [...picked], evidencePath });
      if (result.error) throw new Error(result.error);
      router.push(`/coach/clients/${clientId}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  const row = (p: Purpose, required: boolean) => (
    <label key={p} className="flex gap-3 rounded-lg border border-zinc-200 p-3">
      <input type="checkbox" checked={picked.has(p)} onChange={() => toggle(p)} className="mt-1 h-5 w-5 accent-emerald-700" />
      <span>
        <span className="font-medium text-zinc-900">{PURPOSE_TEXT[p].en.title}</span>
        <span className="ml-2 text-xs text-zinc-600">{required ? "needed for coaching" : "optional"}</span>
        <span className="block text-sm text-zinc-600">{PURPOSE_TEXT[p].en.body}</span>
      </span>
    </label>
  );

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="language" className={label}>Form language signed</label>
          <select id="language" value={language} onChange={(e) => setLanguage(e.target.value as Lang)} className={field}>
            <option value="en">English</option>
            <option value="sw">Kiswahili</option>
          </select>
        </div>
        <div>
          <label htmlFor="method" className={label}>How it was signed</label>
          <select id="method" value={method} onChange={(e) => setMethod(e.target.value as typeof method)} className={field}>
            <option value="in_person_paper">In person, on paper</option>
            <option value="in_person_digital">In person, on a device</option>
          </select>
        </div>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className={label}>What the client agreed to</legend>
        {REQUIRED_PURPOSES.map((p) => row(p, true))}
        {OPTIONAL_PURPOSES.map((p) => row(p, false))}
      </fieldset>
      <div>
        <label htmlFor="scan" className={label}>Photo or scan of the signed form (JPG, PNG, WebP or PDF, up to 10 MB)</label>
        <input id="scan" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" capture="environment" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-sm" />
      </div>
      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      <button type="submit" disabled={busy} className={`${primaryButton} self-start`}>{busy ? "Saving…" : "Save consent"}</button>
    </form>
  );
}
