"use client";
import { useId, useMemo, useState } from "react";
import { BODY_PARTS, BODY_PART_KEYS, filterExercises, groupByBodyPart, type BodyPart } from "@/lib/exercise-groups";

export interface PickerOption {
  id: string;
  label: string;
  /** Body part key (chest, back…); null when not grouped yet. */
  group: string | null;
  /** Extra words to search: Kiswahili name, muscles, equipment. */
  search?: string;
  /** Short note shown under the name, e.g. "Missing: dumbbells". */
  note?: string;
  /** Greys the option out but keeps it pickable. */
  muted?: boolean;
}

/**
 * Exercise chooser: type to search, or tap a body part (Chest, Back, Legs…) to see only those.
 * With `name`, a hidden input carries the chosen id so it works inside a plain form.
 */
export function ExercisePicker({
  options,
  value,
  onChange,
  name,
  label = "Exercise",
  required,
  compact,
}: {
  options: PickerOption[];
  value: string;
  onChange: (id: string) => void;
  name?: string;
  label?: string;
  required?: boolean;
  compact?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [part, setPart] = useState<BodyPart | "all">("all");
  const [open, setOpen] = useState(!value);
  const chosen = options.find((o) => o.id === value);

  const parts = useMemo(() => BODY_PART_KEYS.filter((k) => options.some((o) => o.group === k)), [options]);
  const matches = useMemo(() => filterExercises(options, query, part), [options, query, part]);
  const groups = groupByBodyPart(matches.map((o) => ({ ...o, body_part: o.group })));

  const chip = (active: boolean) =>
    `flex h-8 shrink-0 items-center rounded-full border px-3 text-xs font-semibold ${
      active ? "theme-fixed border-zinc-950 bg-zinc-950 text-white" : "border-zinc-300 bg-white text-zinc-800 hover:border-zinc-950"
    }`;

  const pick = (optionId: string) => {
    onChange(optionId);
    setOpen(false);
    setQuery("");
  };

  return (
    <div className="flex flex-col gap-2">
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}
      <label htmlFor={`${id}-q`} className="block text-sm font-semibold text-zinc-900">
        {label}
        {required ? " *" : ""}
      </label>

      {chosen && !open ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-orange-600 bg-orange-50 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate font-semibold text-zinc-950">{chosen.label}</p>
            {chosen.note ? <p className="text-xs text-amber-900">{chosen.note}</p> : null}
          </div>
          <button type="button" onClick={() => setOpen(true)} className="shrink-0 text-sm font-semibold text-orange-800 underline">
            Change
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-2">
          <input
            id={`${id}-q`}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type an exercise, e.g. squat or bench"
            autoComplete="off"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-base text-zinc-900 placeholder:text-zinc-500"
          />
          <div className="-mx-2 flex gap-1.5 overflow-x-auto px-2 pb-1 sm:flex-wrap" role="tablist" aria-label="Body part">
            <button type="button" role="tab" aria-selected={part === "all"} onClick={() => setPart("all")} className={chip(part === "all")}>
              All
            </button>
            {parts.map((k) => (
              <button key={k} type="button" role="tab" aria-selected={part === k} onClick={() => setPart(k)} className={chip(part === k)}>
                {BODY_PARTS[k].en}
              </button>
            ))}
          </div>
          <div className={`${compact ? "max-h-64" : "max-h-80"} overflow-y-auto`} role="listbox" aria-label="Exercises">
            {groups.length === 0 ? (
              <p className="px-2 py-3 text-sm text-zinc-600">No exercise matches &ldquo;{query}&rdquo;. Try fewer letters or another body part.</p>
            ) : (
              groups.map((g) => (
                <div key={g.key}>
                  <p className="sticky top-0 z-10 bg-white px-2 pb-1 pt-2 text-xs font-bold uppercase tracking-wide text-orange-700">
                    {g.key === "none" ? "Not grouped yet" : BODY_PARTS[g.key].en} · {g.items.length}
                  </p>
                  {g.items.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      role="option"
                      aria-selected={o.id === value}
                      onClick={() => pick(o.id)}
                      className={`flex w-full flex-col items-start rounded-lg px-2 py-2 text-left hover:bg-zinc-100 ${o.id === value ? "bg-orange-50" : ""} ${o.muted ? "opacity-70" : ""}`}
                    >
                      <span className="text-sm font-medium text-zinc-950">{o.label}</span>
                      {o.note ? <span className="text-xs text-amber-900">{o.note}</span> : null}
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
          {chosen ? (
            <button type="button" onClick={() => setOpen(false)} className="self-start px-2 text-xs text-zinc-700 underline">
              Keep {chosen.label}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
