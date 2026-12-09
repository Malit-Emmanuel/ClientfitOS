"use client";
import { useActionState, useState } from "react";
import { addProgrammeItem } from "@/app/coach/clients/programme-actions";
import { field, label, primaryButton } from "@/components/ui";
import { ExercisePicker } from "@/components/ExercisePicker";

export interface ExerciseOption {
  id: string;
  label: string;
  /** Body part, used to group the list (Warm-up, Chest, Back…). */
  group: string | null;
  /** Extra searchable words: Kiswahili name, target, muscles, equipment. */
  search: string;
  fits: boolean;
  missing: string[];
}

export function AddItemForm({ programmeId, options, defaultDay }: { programmeId: string; options: ExerciseOption[]; defaultDay: string }) {
  const [state, action, pending] = useActionState(addProgrammeItem, undefined);
  const [picked, setPicked] = useState("");
  return (
    <form action={action} className="mt-3 flex flex-col gap-4">
      <input type="hidden" name="programme_id" value={programmeId} />
      <div className="max-w-xs">
        <label htmlFor="day_label" className={label}>Day *</label>
        <input id="day_label" name="day_label" required defaultValue={defaultDay} maxLength={40} className={field} />
      </div>
      <ExercisePicker
        name="exercise_id"
        required
        value={picked}
        onChange={setPicked}
        options={options.map((o) => ({ id: o.id, label: o.label, group: o.group, search: o.search, muted: !o.fits, note: o.fits ? undefined : `Missing: ${o.missing.join(", ")}` }))}
      />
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
      <button type="submit" disabled={pending || !picked} className={`${primaryButton} self-start`}>{pending ? "Adding…" : picked ? "Add to programme" : "Choose an exercise first"}</button>
    </form>
  );
}
