"use client";
import { useActionState } from "react";
import { logRequest, type FormState } from "@/app/coach/clients/privacy-actions";
import { field, label, primaryButton } from "@/components/ui";
import { DUE_DAYS, KIND_TEXT, REQUEST_KINDS } from "@/lib/privacy";

export function RequestForm({ clientId, today }: { clientId: string; today: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(logRequest, undefined);
  return (
    <form action={action} className="mt-3 grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="client_id" value={clientId} />
      <div>
        <label htmlFor="kind" className={label}>What did they ask for?</label>
        <select id="kind" name="kind" required className={field} defaultValue="">
          <option value="" disabled>Choose…</option>
          {REQUEST_KINDS.map((k) => (
            <option key={k} value={k}>{KIND_TEXT[k].label} (answer within {DUE_DAYS[k]} days)</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="received_on" className={label}>Date received</label>
        <input id="received_on" name="received_on" type="date" max={today} defaultValue={today} required className={field} />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="details" className={label}>Details (optional)</label>
        <textarea id="details" name="details" rows={2} maxLength={1000} placeholder="e.g. Asked by WhatsApp to correct their date of birth" className={field} />
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" disabled={pending} className={primaryButton}>{pending ? "Saving…" : "Log request"}</button>
        {state?.error ? <p role="alert" className="text-sm text-red-800">{state.error}</p> : null}
        {state?.ok ? <p role="status" className="text-sm text-emerald-800">Logged. The due date is set automatically.</p> : null}
      </div>
    </form>
  );
}
