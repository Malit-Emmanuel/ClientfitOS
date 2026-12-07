"use client";
import { useActionState, useState } from "react";
import { saveNutrition } from "@/app/coach/clients/wellbeing-actions";
import { field, label, primaryButton } from "@/components/ui";

interface Profile {
  disclosure_level: number;
  likes: string | null;
  dislikes: string | null;
  cultural_religious_notes: string | null;
  budget_notes: string | null;
  cooking_access: string | null;
  meal_timing: string | null;
  allergies_intolerances: string | null;
  habits: Record<string, number>;
  is_paused: boolean;
}

const LEVELS = [
  { value: 0, title: "Level 0 — nothing shared", body: "Training, activity, sleep and recovery only; general healthy-eating education." },
  { value: 1, title: "Level 1 — preferences", body: "Foods liked and disliked, culture or religion, budget, cooking access, allergies if volunteered." },
  { value: 2, title: "Level 2 — habit snapshot", body: "Adds simple habits such as meals a day and vegetable servings. No calorie counting." },
];
const HABITS: [string, string][] = [
  ["meals_per_day", "Meals a day"],
  ["protein_servings_per_day", "Protein servings a day (eggs, beans, ndengu, fish, meat…)"],
  ["vegetable_servings_per_day", "Vegetable servings a day (sukuma, managu, kunde…)"],
  ["fruit_servings_per_day", "Fruit servings a day"],
  ["water_glasses_per_day", "Glasses of water a day"],
  ["sugary_drinks_per_day", "Sugary drinks a day (soda, sweet tea…)"],
  ["meals_out_per_week", "Meals bought or eaten out a week"],
];

export function NutritionForm({ clientId, hasConsent, profile }: { clientId: string; hasConsent: boolean; profile: Profile | null }) {
  const [state, action, pending] = useActionState(saveNutrition, undefined);
  const [level, setLevel] = useState(profile?.disclosure_level ?? 0);
  const p = profile;
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="client_id" value={clientId} />
      <fieldset className="flex flex-col gap-2">
        <legend className={label}>What does the client want to share?</legend>
        {LEVELS.map((l) => (
          <label key={l.value} className={`flex gap-3 rounded-lg border p-3 ${level === l.value ? "border-emerald-700 bg-emerald-50" : "border-zinc-200 bg-white"} ${!hasConsent && l.value > 0 ? "opacity-50" : ""}`}>
            <input type="radio" name="disclosure_level" value={l.value} checked={level === l.value} disabled={!hasConsent && l.value > 0} onChange={() => setLevel(l.value)} className="mt-1 h-5 w-5 accent-emerald-700" />
            <span><span className="font-medium text-zinc-900">{l.title}</span><span className="block text-sm text-zinc-700">{l.body}</span></span>
          </label>
        ))}
      </fieldset>

      {level >= 1 ? (
        <fieldset className="flex flex-col gap-3">
          <legend className="text-base font-semibold text-zinc-900">Preferences</legend>
          {[
            ["likes", "Foods they enjoy", "e.g. ugali, githeri, fish, mangoes", p?.likes],
            ["dislikes", "Foods they avoid or dislike", "", p?.dislikes],
            ["cultural_religious_notes", "Cultural or religious practices", "e.g. no pork; fasts during Ramadan", p?.cultural_religious_notes],
            ["budget_notes", "Budget", "e.g. tight mid-month", p?.budget_notes],
            ["cooking_access", "Cooking access and time", "e.g. jiko at home, eats lunch at work canteen", p?.cooking_access],
            ["meal_timing", "Usual meal times", "e.g. no breakfast, late supper", p?.meal_timing],
          ].map(([name, text, ph, value]) => (
            <div key={name as string}>
              <label htmlFor={name as string} className={label}>{text}</label>
              <input id={name as string} name={name as string} defaultValue={(value as string | null) ?? ""} placeholder={ph as string} className={field} />
            </div>
          ))}
          <div>
            <label htmlFor="allergies_intolerances" className={label}>Allergies or intolerances (only if the client volunteers them)</label>
            <input id="allergies_intolerances" name="allergies_intolerances" defaultValue={p?.allergies_intolerances ?? ""} className={field} />
            <p className="mt-1 text-xs text-zinc-600">Sensitive information: kept private to you. Do not record diagnoses beyond what is needed to avoid unsafe food suggestions.</p>
          </div>
        </fieldset>
      ) : null}

      {level === 2 ? (
        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-1 text-base font-semibold text-zinc-900">Habit snapshot (typical day or week)</legend>
          {HABITS.map(([name, text]) => (
            <div key={name}>
              <label htmlFor={name} className={label}>{text}</label>
              <input id={name} name={name} inputMode="decimal" defaultValue={p?.habits?.[name] ?? ""} className={field} />
            </div>
          ))}
        </fieldset>
      ) : null}

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_paused" defaultChecked={p?.is_paused ?? false} className="h-5 w-5 accent-emerald-700" />
        Client has paused food tracking (nothing is deleted)
      </label>
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Saving…" : "Save"}</button>
    </form>
  );
}
