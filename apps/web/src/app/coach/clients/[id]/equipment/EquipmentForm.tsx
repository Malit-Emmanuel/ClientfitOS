"use client";
import { useActionState, useState } from "react";
import { saveEquipment } from "@/app/coach/clients/records-actions";
import { ENV_LABELS, EQUIPMENT_OPTIONS } from "@/lib/labels";
import { field, label, primaryButton } from "@/components/ui";

type Current = Record<string, { equipment: string[]; notes: string | null }>;

export function EquipmentForm({ clientId, current }: { clientId: string; current: Current }) {
  const [state, action, pending] = useActionState(saveEquipment, undefined);
  const [trains, setTrains] = useState<Record<string, boolean>>({ gym: !!current.gym, home: !!current.home, outdoor: !!current.outdoor });
  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="client_id" value={clientId} />
      {(["gym", "home", "outdoor"] as const).map((env) => {
        const have = new Set(current[env]?.equipment ?? []);
        const others = (current[env]?.equipment ?? []).filter((e) => !EQUIPMENT_OPTIONS.includes(e)).join(", ");
        return (
          <fieldset key={env} className="rounded-xl border border-zinc-200 bg-white p-4">
            <legend className="px-1 text-base font-semibold text-zinc-900">{ENV_LABELS[env]}</legend>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name={`${env}_trains`} checked={trains[env]} onChange={(e) => setTrains((t) => ({ ...t, [env]: e.target.checked }))} className="h-5 w-5 accent-emerald-700" />
              Trains here
            </label>
            {trains[env] ? (
              <div className="mt-3 flex flex-col gap-3">
                <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
                  {EQUIPMENT_OPTIONS.map((o) => (
                    <label key={o} className="flex items-center gap-2 text-sm text-zinc-900">
                      <input type="checkbox" name={`${env}_equipment`} value={o} defaultChecked={have.has(o)} className="h-4 w-4 accent-emerald-700" />
                      {o}
                    </label>
                  ))}
                </div>
                <div>
                  <label htmlFor={`${env}_other`} className={label}>Other equipment (comma separated)</label>
                  <input id={`${env}_other`} name={`${env}_other`} defaultValue={others} className={field} />
                </div>
                <div>
                  <label htmlFor={`${env}_notes`} className={label}>Space and safety notes</label>
                  <input id={`${env}_notes`} name={`${env}_notes`} defaultValue={current[env]?.notes ?? ""} placeholder="e.g. small living room, tiled floor, no anchor point" className={field} />
                </div>
              </div>
            ) : null}
          </fieldset>
        );
      })}
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
