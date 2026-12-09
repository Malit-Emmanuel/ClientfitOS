"use client";
import { useState, type ReactNode } from "react";
import { ExercisePicker, type PickerOption } from "@/components/ExercisePicker";
import { BodyMap, bestView } from "@/components/BodyMap";
import { field, label, primaryButton, secondaryButton } from "@/components/ui";
import { BODY_PARTS, BODY_PART_KEYS, type BodyPart } from "@/lib/exercise-groups";
import { PHASES, orderBySuperset, type Phase } from "@/lib/phases";
import { parseDose, type DoseField } from "@/lib/dose";
import type { DayItemInput } from "@/app/coach/clients/programme-actions";
import type { ExerciseOption } from "./AddItemForm";

type Slot = Phase | "core";
type DoseKey = "sets" | "reps" | "durationMin" | "distanceM" | "loadKg" | "restS";
type Dose = Record<DoseKey, string>;
const EMPTY: Dose = { sets: "", reps: "", durationMin: "", distanceM: "", loadKg: "", restS: "" };
const LETTERS = ["A", "B", "C", "D", "E"];
const TRAINABLE = BODY_PART_KEYS.filter((k) => k !== "warm_up");
const ORDER: Slot[] = ["stretch_start", "warm_up", "main", "core", "cool_down", "stretch_end"];
/** The page each part of the day is chosen on. */
const STEP_OF: Record<Slot, number> = { stretch_start: 1, warm_up: 1, main: 2, core: 2, cool_down: 3, stretch_end: 3 };

/** The numbers asked for in each part of the day, with example placeholders. */
const FIELDS: Record<Slot, [DoseKey, string, string, "numeric" | "decimal" | "text"][]> = {
  stretch_start: [["durationMin", "Minutes", "e.g. 5", "decimal"], ["sets", "Sets", "e.g. 1", "numeric"], ["reps", "Reps", "", "text"]],
  warm_up: [["sets", "Sets", "e.g. 2", "numeric"], ["reps", "Reps", "e.g. 20", "text"], ["durationMin", "Minutes", "", "decimal"]],
  main: [["sets", "Sets", "e.g. 3", "numeric"], ["reps", "Reps", "e.g. 10", "text"], ["loadKg", "Weight kg", "", "decimal"], ["restS", "Rest sec", "e.g. 90", "numeric"]],
  core: [["sets", "Sets", "e.g. 3", "numeric"], ["reps", "Reps", "e.g. 15", "text"], ["durationMin", "Minutes", "", "decimal"], ["restS", "Rest sec", "e.g. 45", "numeric"]],
  cool_down: [["distanceM", "Metres", "e.g. 2000", "numeric"], ["durationMin", "Minutes", "", "decimal"], ["sets", "Sets", "", "numeric"], ["reps", "Reps", "", "text"]],
  stretch_end: [["durationMin", "Minutes", "e.g. 5", "decimal"], ["sets", "Sets", "e.g. 1", "numeric"], ["reps", "Reps", "", "text"]],
};

const STEPS = [
  { key: "day", title: "Name the day" },
  { key: "warm", title: "Warm-up" },
  { key: "main", title: "Main workout" },
  { key: "down", title: "Warm-down and final stretch" },
] as const;

/**
 * Builds a training day in four pages, each finished before the next:
 * 1 name the day and tick its body parts, 2 warm-up, 3 main workout (only those body parts, plus core),
 * 4 warm-down and final stretch. Sets, reps and weight are entered on the same page as the exercise.
 */
export function DayBuilder({
  options,
  defaultDay,
  onSave,
  forSession,
  children,
}: {
  options: ExerciseOption[];
  defaultDay: string;
  /** Saves the day; returns an error message, or redirects on success. scheduleAt is an ISO time, or null for now. */
  onSave: (dayLabel: string, items: DayItemInput[], bodyParts: BodyPart[], scheduleAt: string | null) => Promise<{ error?: string } | undefined>;
  /** Starting a session: the last page offers Start working out or Schedule. */
  forSession?: boolean;
  /** Extra fields on the last page, e.g. where the session happens. */
  children?: ReactNode;
}) {
  const [parts, setParts] = useState<BodyPart[]>([]);
  const [day, setDay] = useState(defaultDay);
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState<Record<Slot, string[]>>({ stretch_start: [], warm_up: [], main: [], core: [], cool_down: [], stretch_end: [] });
  const [superset, setSuperset] = useState<Record<string, string>>({});
  const [doses, setDoses] = useState<Record<string, Dose>>({});
  const [skipCore, setSkipCore] = useState(false);
  const [when, setWhen] = useState<"now" | "later">("now");
  const [scheduleAt, setScheduleAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pickerOptions: PickerOption[] = options.map((o) => ({
    id: o.id,
    label: o.label,
    group: o.group,
    search: o.search,
    muted: !o.fits,
    note: o.fits ? undefined : `Missing: ${o.missing.join(", ")}`,
  }));
  // Isolation: once today's body parts are ticked, only their exercises are offered.
  const coreOptions = pickerOptions.filter((o) => o.group === "core");
  const mainOptions = pickerOptions.filter((o) => parts.includes(o.group as BodyPart) && o.group !== "core");
  const sideOptions = pickerOptions.filter((o) => o.group === "warm_up" || o.group === "full_body" || parts.includes(o.group as BodyPart));
  const partsLabel = parts.map((k) => BODY_PARTS[k].en.split(" ")[0]).join(" + ");
  const dayName = day.trim() || (partsLabel ? `${partsLabel} day` : "");
  const nameOf = (id: string) => options.find((o) => o.id === id)?.label ?? "Exercise";
  const groupOf = (id: string) => options.find((o) => o.id === id)?.group ?? null;
  const set = (slot: Slot) => (ids: string[]) => setPicks((p) => ({ ...p, [slot]: ids }));
  const ordered = (slot: Slot) => (slot === "main" || slot === "core" ? orderBySuperset(picks[slot], (id) => superset[id] ?? "") : picks[slot]);
  const total = ORDER.reduce((n, s) => n + picks[s].length, 0);
  const coreMissing = picks.core.length === 0 && !skipCore;
  const dose = (slot: Slot, id: string) => doses[`${slot}:${id}`] ?? EMPTY;
  const setDose = (slot: Slot, id: string, patch: Partial<Dose>) => setDoses((d) => ({ ...d, [`${slot}:${id}`]: { ...dose(slot, id), ...patch } }));
  const togglePart = (k: BodyPart) => setParts((ps) => (ps.includes(k) ? ps.filter((x) => x !== k) : [...ps, k]));

  function go(to: number) {
    setError(null);
    if (to > 0 && parts.length === 0) {
      setStep(0);
      return setError("Tick at least one body part for the day.");
    }
    if (to > 2 && step === 2 && coreMissing) return setError("Core is part of every day: tick at least one core exercise, or tick 'No core today'.");
    setStep(to);
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function done() {
    setError(null);
    if (!dayName) return setError("Name the day first, e.g. Chest day.");
    if (total === 0) return setError("Tick at least one exercise.");
    if (coreMissing) {
      setStep(2);
      return setError("Core is part of every day: tick at least one core exercise, or tick 'No core today'.");
    }
    let iso: string | null = null;
    if (forSession && when === "later") {
      const t = scheduleAt ? new Date(scheduleAt) : null;
      if (!t || Number.isNaN(t.getTime()) || t.getTime() < Date.now()) return setError("Choose a date and time in the future.");
      iso = t.toISOString();
    }
    // Read every number; if one can't be read, go to its page and say which exercise and box.
    const NUMERIC: DoseField[] = ["sets", "durationMin", "distanceM", "loadKg", "restS"];
    const LABEL: Record<DoseField, string> = { sets: "Sets", durationMin: "Minutes", distanceM: "Metres", loadKg: "Weight kg", restS: "Rest sec" };
    const items: DayItemInput[] = [];
    for (const slot of ORDER) {
      for (const id of ordered(slot)) {
        const d = dose(slot, id);
        const vals: Partial<Record<DoseField, number | null>> = {};
        for (const f of NUMERIC) {
          const r = parseDose(f, d[f]);
          if (!r.ok) {
            setStep(STEP_OF[slot]);
            return setError(`${nameOf(id)}, ${LABEL[f]} "${d[f]}": ${r.message}`);
          }
          vals[f] = r.value;
        }
        items.push({
          exerciseId: id,
          phase: slot === "core" ? "main" : slot,
          superset: slot === "main" || slot === "core" ? superset[id] || null : null,
          sets: vals.sets ?? null,
          reps: d.reps.trim().slice(0, 20) || null,
          durationMin: vals.durationMin ?? null,
          distanceM: vals.distanceM ?? null,
          loadKg: vals.loadKg ?? null,
          restS: vals.restS ?? null,
        });
      }
    }
    setBusy(true);
    const result = await onSave(dayName.slice(0, 40), items, parts, iso);
    if (result?.error) {
      setError(result.error);
      setBusy(false);
    }
  }

  /** The ticked exercises of one part, each with its numbers on the same card. */
  const doseList = (slot: Slot) =>
    picks[slot].length ? (
      <ul className="flex flex-col gap-2" aria-label={`${slot === "core" ? "Core" : PHASES[slot].en}: your exercises`}>
        {ordered(slot).map((id) => {
          const d = dose(slot, id);
          const fields = FIELDS[slot];
          const paired = slot === "main" || slot === "core";
          return (
            <li key={id} className="rounded-xl border-2 border-orange-600 bg-white p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  {groupOf(id) ? <BodyMap parts={[groupOf(id)!]} view={bestView(groupOf(id) as BodyPart)} className="h-10 w-auto shrink-0" label="" /> : null}
                  <p className="text-sm font-bold text-zinc-950">{nameOf(id)}</p>
                </div>
                <button type="button" onClick={() => set(slot)(picks[slot].filter((x) => x !== id))} aria-label={`Remove ${nameOf(id)}`} className="-mr-1 -mt-1 h-8 w-8 shrink-0 rounded-full text-lg leading-none text-zinc-700 hover:bg-zinc-100">×</button>
              </div>
              <div className={`mt-1.5 grid gap-1.5 ${fields.length === 4 ? "grid-cols-4" : "grid-cols-3"} ${paired ? "sm:grid-cols-5" : ""}`}>
                {fields.map(([k, t, ph, mode]) => (
                  <label key={k} className="text-[11px] font-semibold text-zinc-700">
                    {t}
                    {(() => {
                      const bad = k !== "reps" && !parseDose(k, d[k]).ok;
                      return (
                        <input aria-label={`${t} for ${nameOf(id)}`} aria-invalid={bad || undefined} inputMode={mode} placeholder={ph} value={d[k]} onChange={(e) => setDose(slot, id, { [k]: e.target.value })} className={`w-full rounded-lg border bg-white px-2 py-1.5 text-base text-zinc-900 ${bad ? "border-red-600 ring-2 ring-red-600/30" : "border-zinc-300"}`} />
                      );
                    })()}
                  </label>
                ))}
                {paired ? (
                  <label className="col-span-2 text-[11px] font-semibold text-zinc-700 sm:col-span-1">
                    Superset
                    <select aria-label={`Superset for ${nameOf(id)}`} value={superset[id] ?? ""} onChange={(e) => setSuperset((s) => ({ ...s, [id]: e.target.value }))} className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-900">
                      <option value="">None</option>
                      {LETTERS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </label>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    ) : null;

  const part = (slot: Slot, title: string, hint: string, opts: PickerOption[], initial: BodyPart | "all" = "all") => (
    <div className="flex flex-col gap-2">
      <div>
        <h4 className="text-base font-bold text-zinc-950">{title}</h4>
        <p className="text-xs text-zinc-700">{hint}</p>
      </div>
      {doseList(slot)}
      <ExercisePicker key={slot} compact hideTags label={picks[slot].length ? "Add more" : "Tick exercises"} value="" onChange={() => {}} selected={picks[slot]} onSelectedChange={set(slot)} options={opts} initialPart={initial} />
    </div>
  );

  const nextLabel = step < STEPS.length - 1 ? `Next: ${STEPS[step + 1].title}` : "";

  return (
    <div className="mt-3 flex flex-col gap-5">
      <div>
        <div className="flex gap-1" aria-hidden>
          {STEPS.map((s, i) => <span key={s.key} className={`h-1.5 flex-1 rounded-full ${i <= step ? "theme-fixed bg-orange-600" : "bg-zinc-200"}`} />)}
        </div>
        <p className="mt-2 text-xs font-bold uppercase tracking-wide text-orange-800">Step {step + 1} of {STEPS.length}{step > 0 && dayName ? ` · ${dayName}` : ""}</p>
        <h3 className="display text-3xl text-zinc-950">{STEPS[step].title}</h3>
      </div>

      {step === 0 ? (
        <section className="flex flex-col gap-4">
          <div>
            {parts.length ? (
              <div className="theme-fixed mb-3 flex items-center gap-4 rounded-2xl bg-zinc-950 p-3 text-white">
                <BodyMap parts={parts} className="h-32 w-auto shrink-0 sm:h-40" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-orange-500">Today you train</p>
                  <p className="display text-2xl leading-tight">{parts.map((k) => BODY_PARTS[k].en).join(" + ")}</p>
                </div>
              </div>
            ) : null}
            <p className="text-sm font-semibold text-zinc-900">What are you training today?</p>
            <p className="text-xs text-zinc-700">Tick one or more. From here on, only these exercises are shown.</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {TRAINABLE.map((k) => {
                const on = parts.includes(k);
                return (
                  <button key={k} type="button" role="checkbox" aria-checked={on} onClick={() => togglePart(k)}
                    className={`flex flex-col items-stretch gap-2 rounded-xl border-2 px-2.5 pb-2.5 pt-2 text-left text-sm font-bold ${on ? "border-orange-600 bg-orange-50 text-zinc-950" : "border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950"}`}>
                    <BodyMap parts={on || parts.length === 0 ? [k] : []} view={bestView(k)} className="mx-auto h-24 w-auto" label="" />
                    <span className="flex items-center gap-2">
                      <span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border-2 text-sm ${on ? "theme-fixed border-orange-600 bg-orange-600 text-zinc-950" : "border-zinc-400 bg-white"}`}>{on ? "✓" : ""}</span>
                      {BODY_PARTS[k].en}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="max-w-sm">
            <label htmlFor="day_label" className={label}>Name of the day</label>
            <input id="day_label" value={day} onChange={(e) => setDay(e.target.value)} maxLength={40} placeholder={partsLabel ? `${partsLabel} day` : "e.g. Chest day"} className={field} />
            <p className="mt-1 text-xs text-zinc-600">Leave empty to use {partsLabel ? `"${partsLabel} day"` : "the body parts you tick"}.</p>
          </div>
        </section>
      ) : null}

      {step === 1 ? (
        <section className="flex flex-col gap-5">
          {part("warm_up", "Warm-up exercises", "Tick each one and fill in sets and reps.", sideOptions, "warm_up")}
          <details className="rounded-2xl border border-zinc-200 p-3" open={picks.stretch_start.length > 0}>
            <summary className="cursor-pointer text-sm font-semibold text-zinc-900">Stretch before the warm-up (optional){picks.stretch_start.length ? ` · ${picks.stretch_start.length}` : ""}</summary>
            <div className="mt-3">{part("stretch_start", "Opening stretch", "Gentle mobility to start.", sideOptions)}</div>
          </details>
        </section>
      ) : null}

      {step === 2 ? (
        <section className="flex flex-col gap-5">
          <div className="-mt-3 flex items-center gap-3">
            <BodyMap parts={parts} className="h-20 w-auto shrink-0" />
            <p className="text-xs font-semibold text-orange-800">Showing only: {parts.map((k) => BODY_PARTS[k].en).join(", ")}</p>
          </div>
          {part("main", "Main exercises", "Tick each one, then fill in sets, reps, weight and rest. Give exercises done back to back the same superset letter.", mainOptions)}
          <div className="rounded-2xl border-2 border-orange-600 p-3">
            {part("core", "Core (every day) *", "At least one core exercise.", coreOptions)}
            <label className="mt-2 flex items-center gap-2 text-sm text-zinc-800">
              <input type="checkbox" checked={skipCore} onChange={(e) => setSkipCore(e.target.checked)} className="h-5 w-5 accent-orange-700" />
              No core today
            </label>
          </div>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="flex flex-col gap-5">
          {part("cool_down", "Warm-down", "E.g. a 2 km easy run. Fill in distance or minutes.", sideOptions, "full_body")}
          {part("stretch_end", "Final stretch", "Stretch the muscles you worked.", sideOptions)}
          {children}
          {forSession ? (
            <fieldset className="flex flex-col gap-2">
              <legend className={label}>When?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {([["now", "Start now", "Begins straight away"], ["later", "Schedule for later", "Pick a date and time"]] as const).map(([k, t, h]) => (
                  <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 px-3 py-3 ${when === k ? "border-orange-600 bg-orange-50" : "border-zinc-300 bg-white"}`}>
                    <input type="radio" name="when" checked={when === k} onChange={() => setWhen(k)} className="mt-1 h-5 w-5 accent-orange-700" />
                    <span><span className="block text-sm font-bold text-zinc-950">{t}</span><span className="block text-xs text-zinc-700">{h}</span></span>
                  </label>
                ))}
              </div>
              {when === "later" ? (
                <div className="max-w-xs">
                  <label htmlFor="schedule_at" className={label}>Date and time</label>
                  <input id="schedule_at" type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} className={field} />
                </div>
              ) : null}
              <p className="text-xs text-zinc-700">A 2-hour countdown starts when the workout starts. At 2 hours you are asked whether to stop or add up to 30 minutes.</p>
            </fieldset>
          ) : null}
          <p className="text-sm text-zinc-800">
            {total} exercise{total === 1 ? "" : "s"}: {picks.stretch_start.length + picks.warm_up.length} warm-up, {picks.main.length + picks.core.length} main, {picks.cool_down.length + picks.stretch_end.length} warm-down and stretch.
          </p>
        </section>
      ) : null}

      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      <div className="flex flex-wrap gap-2 border-t border-zinc-200 pt-4">
        {step > 0 ? <button type="button" onClick={() => go(step - 1)} className={secondaryButton}>Back</button> : null}
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={() => go(step + 1)} disabled={step === 0 && parts.length === 0} className={primaryButton}>
            {step === 0 && parts.length === 0 ? "Tick a body part to continue" : nextLabel}
          </button>
        ) : (
          <button type="button" disabled={busy || total === 0} onClick={done} className={primaryButton}>
            {busy ? "Saving…" : forSession ? (when === "later" ? "Schedule workout" : "Start working out") : "Save the day"}
          </button>
        )}
      </div>
    </div>
  );
}
