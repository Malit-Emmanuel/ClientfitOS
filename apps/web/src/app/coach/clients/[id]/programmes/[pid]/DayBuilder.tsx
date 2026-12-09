"use client";
import { useState, type ReactNode } from "react";
import { ExercisePicker, type PickerOption } from "@/components/ExercisePicker";
import { field, label, primaryButton, secondaryButton } from "@/components/ui";
import { BODY_PARTS, BODY_PART_KEYS, type BodyPart } from "@/lib/exercise-groups";
import { PHASES, PHASE_KEYS, orderBySuperset, type Phase } from "@/lib/phases";
import type { DayItemInput } from "@/app/coach/clients/programme-actions";
import type { ExerciseOption } from "./AddItemForm";

type Slot = Phase | "core";
type Dose = { sets: string; reps: string; durationMin: string; distanceM: string; loadKg: string; restS: string };
const EMPTY: Dose = { sets: "", reps: "", durationMin: "", distanceM: "", loadKg: "", restS: "" };
const LETTERS = ["A", "B", "C", "D", "E"];
type StepKey = Phase | "review" | "parts";
const PHASE_STEPS: { key: StepKey; title: string }[] = [...PHASE_KEYS.map((k) => ({ key: k as StepKey, title: PHASES[k].en })), { key: "review", title: "Review" }];
const TRAINABLE = BODY_PART_KEYS.filter((k) => k !== "warm_up");
const ORDER: Slot[] = ["stretch_start", "warm_up", "main", "core", "cool_down", "stretch_end"];


/**
 * Builds a whole training day in one go: tick exercises for each part of the day,
 * pair main exercises into supersets, add the daily core block, then review and press Done.
 */
export function DayBuilder({
  options,
  defaultDay,
  onSave,
  askBodyParts,
  doneLabel = "save",
  children,
}: {
  options: ExerciseOption[];
  defaultDay: string;
  /** Saves the day; returns an error message, or redirects on success. */
  onSave: (dayLabel: string, items: DayItemInput[], bodyParts: BodyPart[]) => Promise<{ error?: string } | undefined>;
  /** Start by ticking today's body parts, and only show exercises for those. */
  askBodyParts?: boolean;
  doneLabel?: string;
  /** Extra fields shown on the review step, e.g. where the session happens. */
  children?: ReactNode;
}) {
  const STEPS = askBodyParts ? [{ key: "parts" as StepKey, title: "Today's training" }, ...PHASE_STEPS] : PHASE_STEPS;
  const [parts, setParts] = useState<BodyPart[]>([]);
  const [day, setDay] = useState(defaultDay);
  const [step, setStep] = useState(0);
  const [focus, setFocus] = useState<BodyPart | "all">("legs");
  const [picks, setPicks] = useState<Record<Slot, string[]>>({ stretch_start: [], warm_up: [], main: [], core: [], cool_down: [], stretch_end: [] });
  const [superset, setSuperset] = useState<Record<string, string>>({});
  const [doses, setDoses] = useState<Record<string, Dose>>({});
  const [skipCore, setSkipCore] = useState(false);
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
  const coreOptions = pickerOptions.filter((o) => o.group === "core");
  // Isolation: once today's body parts are ticked, only their exercises are offered.
  const isolate = askBodyParts && parts.length > 0;
  const mainOptions = isolate ? pickerOptions.filter((o) => parts.includes(o.group as BodyPart) && o.group !== "core") : pickerOptions;
  const sideOptions = isolate ? pickerOptions.filter((o) => o.group === "warm_up" || o.group === "full_body" || parts.includes(o.group as BodyPart)) : pickerOptions;
  const partsLabel = parts.map((k) => BODY_PARTS[k].en).join(", ");
  const togglePart = (k: BodyPart) => setParts((ps) => (ps.includes(k) ? ps.filter((x) => x !== k) : [...ps, k]));
  const nameOf = (id: string) => options.find((o) => o.id === id)?.label ?? "Exercise";
  const set = (slot: Slot) => (ids: string[]) => setPicks((p) => ({ ...p, [slot]: ids }));
  const ordered = (slot: Slot) => (slot === "main" || slot === "core" ? orderBySuperset(picks[slot], (id) => superset[id] ?? "") : picks[slot]);
  const total = ORDER.reduce((n, s) => n + picks[s].length, 0);
  const current = STEPS[step].key;
  const coreMissing = picks.core.length === 0 && !skipCore;

  const dose = (slot: Slot, id: string) => doses[`${slot}:${id}`] ?? EMPTY;
  const setDose = (slot: Slot, id: string, patch: Partial<Dose>) => setDoses((d) => ({ ...d, [`${slot}:${id}`]: { ...dose(slot, id), ...patch } }));

  async function done() {
    setError(null);
    const dayLabel = day.trim() || partsLabel;
    if (!dayLabel) return setError("Name the day first, e.g. Leg day or Monday.");
    if (total === 0) return setError("Tick at least one exercise.");
    if (coreMissing) {
      setStep(STEPS.findIndex((x) => x.key === "main"));
      return setError("Add at least one core exercise to the main workout, or tick 'No core today'.");
    }
    const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
    const items: DayItemInput[] = ORDER.flatMap((slot) =>
      ordered(slot).map((id) => {
        const d = dose(slot, id);
        return {
          exerciseId: id,
          phase: slot === "core" ? "main" : slot,
          superset: slot === "main" || slot === "core" ? superset[id] || null : null,
          sets: num(d.sets),
          reps: d.reps.trim() || null,
          durationMin: num(d.durationMin),
          distanceM: num(d.distanceM),
          loadKg: num(d.loadKg),
          restS: num(d.restS),
        };
      }),
    );
    setBusy(true);
    const result = await onSave(dayLabel.slice(0, 40), items, parts);
    if (result?.error) {
      setError(result.error);
      setBusy(false);
    }
  }

  const stepper = (
    <ol className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" aria-label="Steps">
      {STEPS.map((s, i) => {
        const count = s.key === "parts" ? parts.length : s.key === "review" ? total : s.key === "main" ? picks.main.length + picks.core.length : picks[s.key].length;
        return (
          <li key={s.key}>
            <button
              type="button"
              onClick={() => setStep(i)}
              aria-current={i === step ? "step" : undefined}
              className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold ${
                i === step ? "theme-fixed border-zinc-950 bg-zinc-950 text-white outline-2 outline-orange-600" : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-950"
              }`}
            >
              {s.key === "review" ? "✓" : `${i + 1}.`} {s.title}
              {count ? <span className="theme-fixed rounded-full bg-orange-600 px-1.5 text-[11px] font-bold text-zinc-950">{count}</span> : null}
            </button>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div className="mt-3 flex flex-col gap-4">
      <div className="max-w-xs">
        <label htmlFor="day_label" className={label}>{askBodyParts ? "Name for today (optional)" : "Day *"}</label>
        <input id="day_label" value={day} onChange={(e) => setDay(e.target.value)} maxLength={40} placeholder={partsLabel || "e.g. Leg day"} className={field} />
      </div>
      {stepper}

      {current === "parts" ? (
        <section className="flex flex-col gap-3">
          <div>
            <h3 className="display text-2xl text-zinc-950">What are you training today?</h3>
            <p className="text-sm text-zinc-700">Tick every body part for today. From here on, only their exercises are shown.</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TRAINABLE.map((k) => {
              const on = parts.includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => togglePart(k)}
                  className={`flex items-center gap-3 rounded-xl border-2 px-3 py-3 text-left text-sm font-bold ${on ? "border-orange-600 bg-orange-50 text-zinc-950" : "border-zinc-300 bg-white text-zinc-900 hover:border-zinc-950"}`}
                >
                  <span aria-hidden className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border-2 text-sm ${on ? "theme-fixed border-orange-600 bg-orange-600 text-zinc-950" : "border-zinc-400 bg-white"}`}>{on ? "✓" : ""}</span>
                  {BODY_PARTS[k].en}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={parts.length === 0} onClick={() => setStep(step + 1)} className={primaryButton}>
              {parts.length ? `Next: ${STEPS[step + 1].title}` : "Tick at least one body part"}
            </button>
          </div>
        </section>
      ) : current !== "review" ? (
        <section className="flex flex-col gap-3">
          <div>
            <h3 className="display text-2xl text-zinc-950">{step + 1}. {PHASES[current].en}</h3>
            <p className="text-sm text-zinc-700">{PHASES[current].hint}. Tick every exercise you want, then go to the next part.</p>
            {isolate ? <p className="mt-1 text-xs font-semibold text-orange-800">Showing only today&apos;s training: {partsLabel}</p> : null}
          </div>

          {current === "main" ? (
            <>
              {askBodyParts ? null : <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-zinc-900">Today&apos;s focus</span>
                <select aria-label="Today's focus" value={focus} onChange={(e) => setFocus(e.target.value as BodyPart | "all")} className="rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-sm text-zinc-900">
                  <option value="all">Any</option>
                  {BODY_PART_KEYS.filter((k) => k !== "warm_up").map((k) => <option key={k} value={k}>{BODY_PARTS[k].en}</option>)}
                </select>
                <span className="text-xs text-zinc-600">Tap another body part (e.g. Arms) to add it as well.</span>
              </div>}
              <ExercisePicker key={`main-${focus}`} label="Main exercises" value="" onChange={() => {}} selected={picks.main} onSelectedChange={set("main")} options={mainOptions} initialPart={askBodyParts ? "all" : focus} />

              <div className="rounded-2xl border-2 border-orange-600 p-3">
                <ExercisePicker key="core" compact label="Core (every day) *" value="" onChange={() => {}} selected={picks.core} onSelectedChange={set("core")} options={coreOptions} />
                <label className="mt-2 flex items-center gap-2 text-sm text-zinc-800">
                  <input type="checkbox" checked={skipCore} onChange={(e) => setSkipCore(e.target.checked)} className="h-5 w-5 accent-orange-700" />
                  No core today
                </label>
              </div>

              {picks.main.length + picks.core.length > 1 ? (
                <div className="rounded-2xl bg-zinc-100 p-3">
                  <p className="text-sm font-semibold text-zinc-950">Supersets</p>
                  <p className="text-xs text-zinc-700">Give exercises done back to back the same letter, e.g. Walking Lunge and Bicep Curl both A.</p>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {[...picks.main, ...picks.core].map((id) => (
                      <li key={id} className="flex items-center justify-between gap-2">
                        <span className="text-sm text-zinc-900">{nameOf(id)}</span>
                        <div className="flex shrink-0 gap-1" role="radiogroup" aria-label={`Superset for ${nameOf(id)}`}>
                          {["", ...LETTERS].map((l) => (
                            <button
                              key={l || "none"}
                              type="button"
                              role="radio"
                              aria-checked={(superset[id] ?? "") === l}
                              onClick={() => setSuperset((s) => ({ ...s, [id]: l }))}
                              className={`h-8 min-w-8 rounded-lg border px-2 text-xs font-bold ${
                                (superset[id] ?? "") === l
                                  ? l
                                    ? "theme-fixed border-orange-600 bg-orange-600 text-zinc-950"
                                    : "theme-fixed border-zinc-950 bg-zinc-950 text-white outline-2 outline-orange-600"
                                  : "border-zinc-300 bg-white text-zinc-800"
                              }`}
                            >
                              {l || "—"}
                            </button>
                          ))}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </>
          ) : (
            <ExercisePicker
              key={current}
              label="Exercises"
              value=""
              onChange={() => {}}
              selected={picks[current]}
              onSelectedChange={set(current)}
              options={sideOptions}
              initialPart={current === "warm_up" ? "warm_up" : "all"}
            />
          )}

          <div className="flex flex-wrap gap-2">
            {step > 0 ? <button type="button" onClick={() => setStep(step - 1)} className={secondaryButton}>Back</button> : null}
            <button type="button" onClick={() => setStep(step + 1)} className={primaryButton}>
              Next: {STEPS[step + 1].title}
            </button>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          <div>
            <h3 className="display text-2xl text-zinc-950">Review {day || partsLabel || "the day"}</h3>
            <p className="text-sm text-zinc-700">Add sets, reps, time or distance where you know them (all optional), then press Done.</p>
          </div>
          {total === 0 ? <p className="rounded-xl bg-zinc-100 p-3 text-sm text-zinc-800">Nothing ticked yet. Go back to Opening stretch to start.</p> : null}
          {ORDER.filter((slot) => picks[slot].length > 0).map((slot) => (
            <div key={slot} className="flex flex-col gap-2">
              <h4 className="border-b border-zinc-200 pb-1 text-xs font-bold uppercase tracking-wide text-orange-700">
                {slot === "core" ? "Main workout · core" : PHASES[slot].en}
              </h4>
              {ordered(slot).map((id) => {
                const d = dose(slot, id);
                const field2 = "w-full rounded-lg border border-zinc-300 bg-white px-2 py-1.5 text-base text-zinc-900";
                return (
                  <div key={id} className="rounded-xl border border-zinc-200 bg-white p-2.5">
                    <p className="text-sm font-semibold text-zinc-950">
                      {(slot === "main" || slot === "core") && superset[id] ? <span className="theme-fixed mr-1.5 rounded bg-orange-600 px-1.5 text-xs font-bold text-zinc-950">{superset[id]}</span> : null}
                      {nameOf(id)}
                    </p>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                      {([
                        ["sets", "Sets", "numeric"],
                        ["reps", "Reps", "text"],
                        ["durationMin", "Min", "decimal"],
                        ["distanceM", "Metres", "numeric"],
                        ["loadKg", "kg", "decimal"],
                        ["restS", "Rest s", "numeric"],
                      ] as const).map(([k, t, mode]) => (
                        <label key={k} className="text-[11px] font-semibold text-zinc-700">
                          {t}
                          <input aria-label={`${t} for ${nameOf(id)}`} inputMode={mode} value={d[k]} onChange={(e) => setDose(slot, id, { [k]: e.target.value })} className={field2} />
                        </label>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
          {coreMissing ? <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">No core exercise yet. Core is part of every day: add one in Main workout, or tick &lsquo;No core today&rsquo;.</p> : null}
          {children}
          {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setStep(step - 1)} className={secondaryButton}>Back</button>
            <button type="button" disabled={busy || total === 0} onClick={done} className={primaryButton}>
              {busy ? "Saving…" : `Done — ${doneLabel} ${total} exercise${total === 1 ? "" : "s"}`}
            </button>
          </div>
        </section>
      )}
      {error && current !== "review" ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
    </div>
  );
}
