/**
 * Measurement entry rules: unit conversion to canonical units, plausibility
 * ranges (impossible values are refused) and data-quality checks (unusual
 * changes are flagged for the coach to verify — they are NOT health alerts).
 */
import { CALCULATOR_VERSION, estimateOneRepMax, inToCm, lbToKg } from "@clientfit/calculators";

export type Category = "anthropometry" | "strength" | "aerobic" | "mobility" | "balance" | "vitals" | "other";

/** Physical tests need a valid PAR-Q+ clearance; body measures need consent only. */
export const NEEDS_CLEARANCE: Category[] = ["strength", "aerobic", "mobility", "balance"];

/** Values outside these ranges are refused as entry errors (canonical units). */
export const PLAUSIBLE: Record<string, [number, number]> = {
  body_mass: [30, 300],
  height: [120, 230],
  waist: [40, 200],
  hip: [50, 220],
  chest: [50, 200],
  arm: [15, 70],
  thigh: [25, 110],
  body_fat_pct: [3, 65],
  resting_hr: [30, 130],
  pushups_max: [0, 200],
  e1rm_squat: [5, 400],
  e1rm_bench: [5, 350],
  e1rm_deadlift: [5, 450],
  plank_hold: [0, 1200],
  sit_to_stand_30s: [0, 60],
  run_5k: [720, 7200],
  step_test_recovery_hr: [40, 200],
  sit_and_reach: [-40, 60],
  single_leg_balance: [0, 300],
};

/** Change between two readings that is unusual enough to ask the coach to verify. */
const UNUSUAL_PCT: Record<string, number> = {
  body_mass: 5,
  height: 2,
  waist: 8,
  hip: 8,
  chest: 8,
  arm: 10,
  thigh: 10,
  body_fat_pct: 25,
};

export interface EntryInput {
  typeCode: string;
  canonicalUnit: string;
  value?: number; // in the unit given by `unit`
  unit?: string; // kg | lb | cm | in | % | bpm | reps | s | mm:ss
  timeText?: string; // "mm:ss" or "h:mm:ss" for timed tests
  loadKg?: number; // e1RM tests
  reps?: number; // e1RM tests
}

export interface Converted {
  value: number;
  unit: string;
  originalValue: number | null;
  originalUnit: string | null;
  method?: string;
}

export function parseDuration(text: string): number | null {
  const parts = text.trim().split(":").map((p) => p.trim());
  if (parts.length < 1 || parts.length > 3 || parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null;
  const nums = parts.map(Number);
  if (nums.length === 3) return nums[0] * 3600 + nums[1] * 60 + nums[2];
  if (nums.length === 2) return nums[0] * 60 + nums[1];
  return nums[0];
}

export function formatValue(value: number, unit: string): string {
  if (unit === "s" && value >= 60) {
    const h = Math.floor(value / 3600);
    const m = Math.floor((value % 3600) / 60);
    const s = Math.round(value % 60);
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
  }
  const rounded = Math.round(value * 10) / 10;
  return `${rounded} ${unit}`;
}

export function convert(input: EntryInput): Converted {
  const { typeCode, canonicalUnit } = input;
  if (typeCode.startsWith("e1rm_")) {
    if (!input.loadKg || !input.reps) throw new Error("Enter the load lifted and the number of reps.");
    const r = estimateOneRepMax(input.loadKg, input.reps, "epley");
    return {
      value: r.estimateKg,
      unit: "kg",
      originalValue: null,
      originalUnit: null,
      method: `Estimated (Epley) from ${input.reps} reps at ${input.loadKg} kg · calculators ${CALCULATOR_VERSION}`,
    };
  }
  if (canonicalUnit === "s" && input.timeText) {
    const secs = parseDuration(input.timeText);
    if (secs === null) throw new Error("Enter the time as minutes:seconds, e.g. 27:45.");
    return { value: secs, unit: "s", originalValue: null, originalUnit: null };
  }
  if (input.value === undefined || Number.isNaN(input.value)) throw new Error("Enter a value.");
  const unit = input.unit ?? canonicalUnit;
  if (canonicalUnit === "kg" && unit === "lb") return { value: round(lbToKg(input.value)), unit: "kg", originalValue: input.value, originalUnit: "lb" };
  if (canonicalUnit === "cm" && unit === "in") return { value: round(inToCm(input.value)), unit: "cm", originalValue: input.value, originalUnit: "in" };
  if (unit !== canonicalUnit) throw new Error(`Use ${canonicalUnit} for this measure.`);
  return { value: input.value, unit: canonicalUnit, originalValue: null, originalUnit: null };
}

export function checkPlausible(typeCode: string, value: number): string | null {
  const range = PLAUSIBLE[typeCode];
  if (!range) return null;
  const [lo, hi] = range;
  return value < lo || value > hi ? `That value looks like a typing error (expected ${lo}–${hi}). Please check it.` : null;
}

/** Returns 'needs_verification' when the change from the previous reading is unusually large. */
export function qualityFlag(typeCode: string, value: number, previous: { value: number; measuredAt: Date } | null, measuredAt: Date): "ok" | "needs_verification" {
  if (!previous) return "ok";
  const threshold = UNUSUAL_PCT[typeCode];
  if (!threshold || previous.value === 0) return "ok";
  const days = Math.abs(measuredAt.getTime() - previous.measuredAt.getTime()) / 86_400_000;
  if (days > 30) return "ok";
  const pct = (Math.abs(value - previous.value) / Math.abs(previous.value)) * 100;
  return pct > threshold ? "needs_verification" : "ok";
}

function round(v: number) {
  return Math.round(v * 10) / 10;
}
