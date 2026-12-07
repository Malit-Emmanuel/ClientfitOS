"use client";
import { useActionState } from "react";
import { addCheckIn } from "@/app/coach/clients/wellbeing-actions";
import { field, label, primaryButton } from "@/components/ui";

const ITEMS: [string, string, string, string][] = [
  ["sleep_quality", "Sleep quality", "very poor", "very good"],
  ["energy", "Energy", "very low", "very high"],
  ["stress", "Stress", "none", "very high"],
  ["soreness", "Muscle soreness", "none", "very sore"],
  ["mood", "Mood", "very low", "very good"],
  ["recovery", "Feels recovered", "not at all", "fully"],
];

export function CheckInForm({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState(addCheckIn, undefined);
  return (
    <form action={action} className="mt-3 flex flex-col gap-4">
      <input type="hidden" name="client_id" value={clientId} />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="checked_on" className={label}>Date</label>
          <input id="checked_on" name="checked_on" type="date" defaultValue={new Date().toISOString().slice(0, 10)} className={field} />
        </div>
        <div>
          <label htmlFor="sleep_hours" className={label}>Sleep last night (hours)</label>
          <input id="sleep_hours" name="sleep_hours" inputMode="decimal" placeholder="7" className={field} />
        </div>
      </div>
      {ITEMS.map(([name, text, low, high]) => (
        <fieldset key={name}>
          <legend className={label}>{text} <span className="font-normal text-zinc-600">(1 = {low}, 5 = {high})</span></legend>
          <div className="flex gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="flex-1">
                <input type="radio" name={name} value={n} className="peer sr-only" />
                <span className="block cursor-pointer rounded-lg border border-zinc-300 bg-white py-2 text-center text-base font-semibold text-zinc-800 peer-checked:border-emerald-700 peer-checked:bg-emerald-700 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-600">{n}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      <div>
        <label htmlFor="notes" className={label}>Notes (optional)</label>
        <input id="notes" name="notes" maxLength={1000} className={field} />
      </div>
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Saving…" : "Save check-in"}</button>
    </form>
  );
}
