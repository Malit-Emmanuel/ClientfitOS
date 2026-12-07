"use client";
import { useActionState } from "react";
import { saveExercise } from "./actions";
import { EQUIPMENT_OPTIONS } from "@/lib/labels";
import { BODY_PARTS } from "@/lib/exercise-groups";
import { field, label, primaryButton } from "@/components/ui";

export interface ExerciseValues {
  id?: string;
  code?: string | null;
  name_en?: string;
  name_sw?: string | null;
  category?: string;
  body_part?: string | null;
  target?: string | null;
  muscles?: string[];
  difficulty?: number | null;
  environments?: string[];
  equipment?: string[];
  equipment_any?: string[];
  equipment_note?: string | null;
  cues_en?: string | null;
  cues_sw?: string | null;
  safety_notes?: string | null;
  regression_id?: string | null;
  progression_id?: string | null;
  is_published?: boolean;
}

const CATEGORIES: Record<string, string> = {
  warm_up: "Warm-up",
  lower_body: "Lower Body", upper_push: "Upper Push", upper_pull: "Upper Pull", core: "Core", power: "Power",
  cardio: "Cardio", carry: "Carry", mobility: "Mobility", balance: "Balance", recovery: "Recovery",
};
const EQUIPMENT = EQUIPMENT_OPTIONS.filter((e) => e !== "bodyweight only");

export function ExerciseForm({ values, others }: { values: ExerciseValues; others: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(saveExercise, undefined);
  const req = new Set(values.equipment ?? []);
  const any = new Set(values.equipment_any ?? []);
  const envs = new Set(values.environments ?? ["gym"]);
  return (
    <form action={action} className="flex flex-col gap-4">
      {values.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-[8rem_1fr_1fr]">
        <div>
          <label htmlFor="code" className={label}>ID</label>
          <input id="code" name="code" defaultValue={values.code ?? ""} placeholder="EX051" className={field} />
        </div>
        <div>
          <label htmlFor="name_en" className={label}>Name (English) *</label>
          <input id="name_en" name="name_en" required defaultValue={values.name_en ?? ""} className={field} />
        </div>
        <div>
          <label htmlFor="name_sw" className={label}>Jina (Kiswahili)</label>
          <input id="name_sw" name="name_sw" defaultValue={values.name_sw ?? ""} className={field} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="body_part" className={label}>Body part *</label>
          <select id="body_part" name="body_part" required defaultValue={values.body_part ?? ""} className={field}>
            <option value="" disabled>Choose…</option>
            {Object.entries(BODY_PARTS).map(([k, v]) => <option key={k} value={k}>{v.en}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="target" className={label}>Target muscle</label>
          <input id="target" name="target" maxLength={60} defaultValue={values.target ?? ""} placeholder="e.g. Upper chest, Hamstrings" className={field} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="category" className={label}>Type *</label>
          <select id="category" name="category" required defaultValue={values.category ?? ""} className={field}>
            <option value="" disabled>Choose…</option>
            {Object.entries(CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="difficulty" className={label}>Level</label>
          <select id="difficulty" name="difficulty" defaultValue={String(values.difficulty ?? 1)} className={field}>
            <option value="1">Beginner</option>
            <option value="2">Intermediate</option>
            <option value="3">Advanced</option>
          </select>
        </div>
        <div>
          <label htmlFor="muscles" className={label}>Primary muscles</label>
          <input id="muscles" name="muscles" defaultValue={(values.muscles ?? []).join(", ")} placeholder="Quads, glutes" className={field} />
        </div>
      </div>
      <fieldset>
        <legend className={label}>Can be done at *</legend>
        <div className="flex gap-4">
          {["gym", "home", "outdoor"].map((e) => (
            <label key={e} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="environments" value={e} defaultChecked={envs.has(e)} className="h-5 w-5 accent-orange-700" />
              {e[0].toUpperCase() + e.slice(1)}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="rounded-lg border border-zinc-200 p-3">
        <legend className="px-1 text-sm font-medium text-zinc-900">Equipment (leave both empty for bodyweight)</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <p className="mb-1 text-sm font-medium text-zinc-800">All of these are needed</p>
            {EQUIPMENT.map((o) => (
              <label key={o} className="flex items-center gap-2 text-sm"><input type="checkbox" name="equipment" value={o} defaultChecked={req.has(o)} className="h-4 w-4 accent-orange-700" />{o}</label>
            ))}
          </div>
          <div>
            <p className="mb-1 text-sm font-medium text-zinc-800">Any one of these will do</p>
            {EQUIPMENT.map((o) => (
              <label key={o} className="flex items-center gap-2 text-sm"><input type="checkbox" name="equipment_any" value={o} defaultChecked={any.has(o)} className="h-4 w-4 accent-orange-700" />{o}</label>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <label htmlFor="equipment_note" className={label}>Equipment note (shown to coach)</label>
          <input id="equipment_note" name="equipment_note" defaultValue={values.equipment_note ?? ""} className={field} />
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="cues_en" className={label}>Coaching cue (English)</label>
          <textarea id="cues_en" name="cues_en" rows={2} defaultValue={values.cues_en ?? ""} className={field} />
        </div>
        <div>
          <label htmlFor="cues_sw" className={label}>Maelekezo (Kiswahili)</label>
          <textarea id="cues_sw" name="cues_sw" rows={2} defaultValue={values.cues_sw ?? ""} className={field} />
        </div>
      </div>
      <div>
        <label htmlFor="safety_notes" className={label}>Safety notes / when to stop</label>
        <textarea id="safety_notes" name="safety_notes" rows={2} defaultValue={values.safety_notes ?? ""} placeholder="e.g. stop if pain in the knee; regress to box squat" className={field} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(["regression_id", "progression_id"] as const).map((k) => (
          <div key={k}>
            <label htmlFor={k} className={label}>{k === "regression_id" ? "Easier version (regression)" : "Harder version (progression)"}</label>
            <select id={k} name={k} defaultValue={values[k] ?? ""} className={field}>
              <option value="">None</option>
              {others.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
            </select>
          </div>
        ))}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_published" defaultChecked={values.is_published ?? true} className="h-5 w-5 accent-orange-700" />
        Reviewed and ready to use
      </label>
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Saving…" : "Save exercise"}</button>
    </form>
  );
}
