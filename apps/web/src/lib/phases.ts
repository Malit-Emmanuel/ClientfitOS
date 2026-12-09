/** The parts of a training day, in the order they happen. */
export const PHASES = {
  stretch_start: { en: "Opening stretch", sw: "Kunyoosha mwanzo", hint: "Gentle mobility to start" },
  warm_up: { en: "Warm-up", sw: "Kupasha mwili joto", hint: "Raise heart rate and body temperature" },
  main: { en: "Main workout", sw: "Mazoezi makuu", hint: "The training for the day" },
  cool_down: { en: "Cool-down", sw: "Kupoza mwili", hint: "Bring the heart rate back down" },
  stretch_end: { en: "Closing stretch", sw: "Kunyoosha mwisho", hint: "Stretch the muscles worked" },
} as const;

export type Phase = keyof typeof PHASES;
export const PHASE_KEYS = Object.keys(PHASES) as Phase[];
export const isPhase = (v: unknown): v is Phase => typeof v === "string" && v in PHASES;
export const phaseOf = (v: unknown): Phase => (isPhase(v) ? v : "main");

/** Sorts items by part of the day first, then by their position within the day. */
export function byPhaseThenPosition<T extends { phase?: string | null; position?: number | null }>(a: T, b: T): number {
  return PHASE_KEYS.indexOf(phaseOf(a.phase)) - PHASE_KEYS.indexOf(phaseOf(b.phase)) || (a.position ?? 0) - (b.position ?? 0);
}

/** Splits items into the parts of the day, in order, leaving out empty parts. */
export function groupByPhase<T extends { phase?: string | null }>(items: T[]): { phase: Phase; items: T[] }[] {
  return PHASE_KEYS.map((phase) => ({ phase, items: items.filter((i) => phaseOf(i.phase) === phase) })).filter((g) => g.items.length > 0);
}

/** Keeps superset partners together: each letter's exercises follow the first one ticked with that letter. */
export function orderBySuperset(ids: string[], letterOf: (id: string) => string): string[] {
  const out: string[] = [];
  for (const id of ids) {
    if (out.includes(id)) continue;
    const l = letterOf(id);
    out.push(...(l ? ids.filter((x) => letterOf(x) === l) : [id]));
  }
  return out;
}
