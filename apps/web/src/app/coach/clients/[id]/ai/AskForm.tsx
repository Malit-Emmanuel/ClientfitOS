"use client";
import { useActionState } from "react";
import { askAi, type AskState } from "@/app/coach/clients/ai-actions";
import { field, label, primaryButton } from "@/components/ui";

export function AskForm({ clientId, defaultLanguage }: { clientId: string; defaultLanguage: string }) {
  const [state, action, pending] = useActionState<AskState, FormData>(askAi, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="client_id" value={clientId} />
      <div>
        <label htmlFor="question" className={label}>Your question</label>
        <textarea id="question" name="question" rows={3} maxLength={1000} required className={field}
          placeholder="e.g. How many days a week should this client do strength training?" />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="language" className={label}>Answer in</label>
          <select id="language" name="language" defaultValue={defaultLanguage === "sw" ? "sw" : "en"} className={field}>
            <option value="en">English</option>
            <option value="sw">Kiswahili</option>
          </select>
        </div>
        <button type="submit" disabled={pending} className={primaryButton}>{pending ? "Checking…" : "Ask"}</button>
      </div>
      {state?.error ? <p role="alert" className="text-sm text-red-700">{state.error}</p> : null}
    </form>
  );
}
