"use client";
import { useActionState, useState } from "react";
import { addMeasurement } from "@/app/coach/clients/records-actions";
import { CATEGORY_LABELS } from "@/lib/labels";
import { field, label, primaryButton } from "@/components/ui";

export interface MeasureType {
  code: string;
  name_en: string;
  name_sw: string | null;
  category: string;
  canonical_unit: string;
}

const today = () => new Date().toISOString().slice(0, 10);

export function MeasurementForm({ clientId, types, defaultType, supersedesId }: { clientId: string; types: MeasureType[]; defaultType?: string; supersedesId?: string }) {
  const [state, action, pending] = useActionState(addMeasurement, undefined);
  const [code, setCode] = useState(defaultType ?? "");
  const type = types.find((t) => t.code === code);
  const isE1rm = code.startsWith("e1rm_");
  const isTimed = type?.canonical_unit === "s" && !isE1rm;
  const unitChoices = type?.canonical_unit === "kg" ? ["kg", "lb"] : type?.canonical_unit === "cm" ? ["cm", "in"] : type ? [type.canonical_unit] : [];
  const groups = [...new Set(types.map((t) => t.category))];

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="client_id" value={clientId} />
      {supersedesId ? <input type="hidden" name="supersedes_id" value={supersedesId} /> : null}
      <div>
        <label htmlFor="type_code" className={label}>What did you measure? *</label>
        <select id="type_code" name="type_code" required value={code} onChange={(e) => setCode(e.target.value)} className={field} disabled={!!supersedesId && !!defaultType}>
          <option value="" disabled>Choose…</option>
          {groups.map((g) => (
            <optgroup key={g} label={CATEGORY_LABELS[g] ?? g}>
              {types.filter((t) => t.category === g).map((t) => (
                <option key={t.code} value={t.code}>{t.name_en}{t.name_sw ? ` — ${t.name_sw}` : ""}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {supersedesId && defaultType ? <input type="hidden" name="type_code" value={code} /> : null}
      </div>

      {type ? (
        <>
          {isE1rm ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="load_kg" className={label}>Load lifted (kg) *</label>
                <input id="load_kg" name="load_kg" inputMode="decimal" required className={field} />
              </div>
              <div>
                <label htmlFor="reps" className={label}>Reps completed with good form (1–12) *</label>
                <input id="reps" name="reps" inputMode="numeric" required className={field} />
              </div>
              <p className="text-xs text-zinc-600 sm:col-span-2">The 1RM is calculated (Epley) and always labelled as an estimate. Use a submaximal set — no maximal testing needed.</p>
            </div>
          ) : isTimed ? (
            <div className="max-w-xs">
              <label htmlFor="time_text" className={label}>Time (min:sec, or seconds) *</label>
              <input id="time_text" name="time_text" required placeholder="27:45" className={field} />
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="value" className={label}>Value *</label>
                <input id="value" name="value" inputMode="decimal" required className={field} />
              </div>
              <div>
                <label htmlFor="unit" className={label}>Unit</label>
                <select id="unit" name="unit" className={field} defaultValue={type.canonical_unit}>
                  {unitChoices.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="measured_on" className={label}>Date *</label>
              <input id="measured_on" name="measured_on" type="date" required defaultValue={today()} max={today()} className={field} />
            </div>
            <div>
              <label htmlFor="measured_time" className={label}>Time of day</label>
              <input id="measured_time" name="measured_time" type="time" className={field} />
            </div>
          </div>
          <details className="rounded-lg border border-zinc-200 p-3">
            <summary className="cursor-pointer text-sm font-medium text-zinc-900">How it was measured (helps compare like with like)</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="device" className={label}>Device or equipment</label>
                <input id="device" name="device" placeholder="e.g. gym scale, tape measure" className={field} />
              </div>
              <div>
                <label htmlFor="method" className={label}>Method</label>
                <input id="method" name="method" placeholder="e.g. waist at navel" className={field} />
              </div>
              <div>
                <label htmlFor="protocol" className={label}>Protocol</label>
                <input id="protocol" name="protocol" placeholder="e.g. after 5-min warm-up" className={field} />
              </div>
              <div>
                <label htmlFor="conditions" className={label}>Conditions</label>
                <input id="conditions" name="conditions" placeholder="e.g. morning, before breakfast" className={field} />
              </div>
            </div>
          </details>
        </>
      ) : null}

      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending || !type} className={`${primaryButton} self-start`}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
