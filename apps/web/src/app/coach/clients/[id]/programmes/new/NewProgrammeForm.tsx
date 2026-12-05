"use client";
import { useActionState } from "react";
import { createProgramme } from "@/app/coach/clients/programme-actions";
import { field, label, primaryButton } from "@/components/ui";

export function NewProgrammeForm({ clientId, goals, environments }: { clientId: string; goals: { id: string; label: string }[]; environments: string[] }) {
  const [state, action, pending] = useActionState(createProgramme, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="client_id" value={clientId} />
      <div>
        <label htmlFor="title" className={label}>Title *</label>
        <input id="title" name="title" required maxLength={120} placeholder="e.g. Foundation strength — 6 weeks" className={field} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="environment" className={label}>Where it will be done</label>
          <select id="environment" name="environment" className={field} defaultValue={environments[0] ?? ""}>
            <option value="">Mixed / not set</option>
            {["gym", "home", "outdoor"].map((e) => (
              <option key={e} value={e}>{e[0].toUpperCase() + e.slice(1)}{environments.includes(e) ? "" : " (equipment not recorded)"}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="goal_id" className={label}>Goal it supports</label>
          <select id="goal_id" name="goal_id" className={field} defaultValue={goals[0]?.id ?? ""}>
            <option value="">None</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="starts_on" className={label}>Start date</label>
          <input id="starts_on" name="starts_on" type="date" className={field} />
        </div>
        <div>
          <label htmlFor="ends_on" className={label}>End / review date</label>
          <input id="ends_on" name="ends_on" type="date" className={field} />
        </div>
      </div>
      <div>
        <label htmlFor="rationale" className={label}>Why this plan (shared with the client later)</label>
        <textarea id="rationale" name="rationale" rows={3} maxLength={2000} placeholder="e.g. Build a base with 3 full-body sessions a week; progress load when all reps feel like RPE 7 or less." className={field} />
      </div>
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Creating…" : "Create draft"}</button>
    </form>
  );
}
