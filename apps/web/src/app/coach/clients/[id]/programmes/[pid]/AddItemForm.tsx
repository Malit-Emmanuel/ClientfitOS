"use client";
import { useActionState, useState } from "react";
import { addProgrammeItem } from "@/app/coach/clients/programme-actions";
import { field, label, primaryButton } from "@/components/ui";
import { BODY_PARTS, groupByBodyPart } from "@/lib/exercise-groups";

export interface ExerciseOption {
  id: string;
  label: string;
  /** Body part, used to group the list (Warm-up, Chest, Back…). */
  group: string | null;
  fits: boolean;
  missing: string[];
}

export function AddItemForm({ programmeId, options, defaultDay }: { programmeId: string; options: ExerciseOption[]; defaultDay: string }) {
  const [state, action, pending] = useActionState(addProgrammeItem, undefined);
  const [picked, setPicked] = useState("");
  const chosen = options.find((o) => o.id === picked);
  return (
    <form action={action} className="mt-3 flex flex-col gap-4">
      <input type="hidden" name="programme_id" value={programmeId} />
      <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
        <div>
          <label htmlFor="day_label" className={label}>Day *</label>
          <input id="day_label" name="day_label" required defaultValue={defaultDay} maxLength={40} className={field} />
        </div>
        <div>
          <label htmlFor="exercise_id" className={label}>Exercise *</label>
          <select id="exercise_id" name="exercise_id" required value={picked} onChange={(e) => setPicked(e.target.value)} className={field}>
            <option value="" disabled>Choose…</option>
            {groupByBodyPart(options.map((o) => ({ ...o, body_part: o.group }))).map((g) => (
              <optgroup key={g.key} label={g.key === "none" ? "Not grouped yet" : BODY_PARTS[g.key].en}>
                {g.items.map((o) => (
                  <option key={o.id} value={o.id}>{o.label}{o.fits ? "" : " (missing equipment)"}</option>
                ))}
              </optgroup>
            ))}
          </select>
          {chosen && !chosen.fits ? <p className="mt-1 text-xs text-amber-900">Missing: {chosen.missing.join(", ")}</p> : null}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["sets", "Sets", "3"],
          ["reps", "Reps", "8–10"],
          ["load_kg", "Load (kg)", ""],
          ["rest_s", "Rest (sec)", "90"],
          ["rpe_target", "Target RPE", "7"],
          ["rir_target", "Target RIR", "2"],
          ["duration_min", "Duration (min)", ""],
          ["distance_m", "Distance (m)", ""],
        ].map(([name, text, ph]) => (
          <div key={name}>
            <label htmlFor={name} className={label}>{text}</label>
            <input id={name} name={name} inputMode={name === "reps" ? "text" : "decimal"} placeholder={ph} className={field} />
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
        <div>
          <label htmlFor="tempo" className={label}>Tempo</label>
          <input id="tempo" name="tempo" placeholder="3-1-1" className={field} />
        </div>
        <div>
          <label htmlFor="notes" className={label}>Notes</label>
          <input id="notes" name="notes" placeholder="e.g. regress to box squat if knees ache" className={field} />
        </div>
      </div>
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Adding…" : "Add to programme"}</button>
    </form>
  );
}
