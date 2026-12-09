"use client";
import { useActionState, useState } from "react";
import { addProgrammeItem } from "@/app/coach/clients/programme-actions";
import { field, label, primaryButton } from "@/components/ui";
import { ExercisePicker } from "@/components/ExercisePicker";
import { PHASES, PHASE_KEYS, type Phase } from "@/lib/phases";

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

export function AddItemForm({ programmeId, options, defaultDay, defaultPhase }: { programmeId: string; options: ExerciseOption[]; defaultDay: string; defaultPhase: Phase }) {
  const [state, action, pending] = useActionState(addProgrammeItem, undefined);
  const [picked, setPicked] = useState<string[]>([]);
  const [phase, setPhase] = useState<Phase>(defaultPhase);
  return (
    <form action={action} className="mt-3 flex flex-col gap-4">
      <input type="hidden" name="programme_id" value={programmeId} />
      <div className="max-w-xs">
        <label htmlFor="day_label" className={label}>Day *</label>
        <input id="day_label" name="day_label" required defaultValue={defaultDay} maxLength={40} className={field} />
      </div>
      <fieldset>
        <legend className={label}>Part of the day *</legend>
        <input type="hidden" name="phase" value={phase} />
        <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-5" role="radiogroup" aria-label="Part of the day">
          {PHASE_KEYS.map((k, i) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={phase === k}
              onClick={() => setPhase(k)}
              className={`rounded-xl border px-3 py-2 text-left text-sm ${
                phase === k ? "theme-fixed border-zinc-950 bg-zinc-950 text-white outline-2 outline-orange-600" : "border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950"
              }`}
            >
              <span className="block font-bold">{i + 1}. {PHASES[k].en}</span>
              <span className={`block text-xs ${phase === k ? "text-zinc-300" : "text-zinc-600"}`}>{PHASES[k].hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
      <ExercisePicker
        name="exercise_id"
        label="Exercises (tick one or more)"
        required
        value=""
        onChange={() => {}}
        selected={picked}
        onSelectedChange={setPicked}
        initialPart={defaultPhase === "warm_up" ? "warm_up" : "all"}
        options={options.map((o) => ({ id: o.id, label: o.label, group: o.group, search: o.search, muted: !o.fits, note: o.fits ? undefined : `Missing: ${o.missing.join(", ")}` }))}
      />
      {picked.length > 1 ? <p className="-mt-2 text-xs text-zinc-700">The sets, reps and times below apply to each ticked exercise. Leave them blank where they don&apos;t fit, e.g. use Duration for a 1-minute warm-up drill.</p> : null}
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
      <button type="submit" disabled={pending || picked.length === 0} className={`${primaryButton} self-start`}>{pending ? "Adding…" : picked.length === 0 ? "Tick at least one exercise" : `Add ${picked.length} to ${PHASES[phase].en}`}</button>
    </form>
  );
}
