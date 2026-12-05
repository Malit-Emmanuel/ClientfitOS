"use client";
import { useActionState } from "react";
import { addGoal } from "@/app/coach/clients/records-actions";
import { GOAL_LABELS } from "@/lib/labels";
import { field, label, primaryButton } from "@/components/ui";

export function GoalForm({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState(addGoal, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="client_id" value={clientId} />
      <div>
        <label htmlFor="goal_type" className={label}>Goal type *</label>
        <select id="goal_type" name="goal_type" required className={field} defaultValue="">
          <option value="" disabled>Choose…</option>
          {Object.entries(GOAL_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="description" className={label}>Goal in the client&apos;s words</label>
        <input id="description" name="description" maxLength={500} placeholder="e.g. Walk up the stairs at work without stopping" className={field} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="baseline_value" className={label}>Baseline</label>
          <input id="baseline_value" name="baseline_value" inputMode="decimal" className={field} />
        </div>
        <div>
          <label htmlFor="target_value" className={label}>Target</label>
          <input id="target_value" name="target_value" inputMode="decimal" className={field} />
        </div>
        <div>
          <label htmlFor="unit" className={label}>Unit</label>
          <input id="unit" name="unit" maxLength={20} placeholder="kg, cm, reps, min…" className={field} />
        </div>
      </div>
      <div className="max-w-xs">
        <label htmlFor="target_date" className={label}>Target date</label>
        <input id="target_date" name="target_date" type="date" className={field} />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_primary" className="h-5 w-5 accent-emerald-700" /> This is the main goal
      </label>
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Saving…" : "Save goal"}</button>
    </form>
  );
}
