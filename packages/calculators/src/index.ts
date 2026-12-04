/**
 * @clientfit/calculators
 * Every function is pure, unit-tested and versioned. Results are stored with
 * CALCULATOR_VERSION so any number shown to a coach or client can be traced.
 */
export const CALCULATOR_VERSION = "0.1.0";

// ---------------------------------------------------------------------------
// Units — canonical internal units are kg, cm, s (Blueprint §12)
// ---------------------------------------------------------------------------
const KG_PER_LB = 0.45359237;
const CM_PER_IN = 2.54;

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}
export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}
export function inToCm(inches: number): number {
  return inches * CM_PER_IN;
}
export function cmToIn(cm: number): number {
  return cm / CM_PER_IN;
}

// ---------------------------------------------------------------------------
// Estimated one-repetition maximum (always labelled "estimated")
// Epley (1985): 1RM = w * (1 + reps/30)
// Brzycki (1993): 1RM = w * 36 / (37 - reps)
// Estimates lose accuracy above ~10 reps, so they are refused beyond 12.
// ---------------------------------------------------------------------------
export type E1rmFormula = "epley" | "brzycki";

export interface E1rmResult {
  estimateKg: number;
  formula: E1rmFormula;
  label: "estimated";
  calculatorVersion: string;
}

export function estimateOneRepMax(loadKg: number, reps: number, formula: E1rmFormula = "epley"): E1rmResult {
  if (!(loadKg > 0)) throw new RangeError("loadKg must be greater than 0");
  if (!Number.isInteger(reps) || reps < 1) throw new RangeError("reps must be a whole number of at least 1");
  if (reps > 12) throw new RangeError("Estimates are unreliable above 12 reps; use a lower-rep set");
  const estimate =
    reps === 1 ? loadKg : formula === "epley" ? loadKg * (1 + reps / 30) : (loadKg * 36) / (37 - reps);
  return { estimateKg: round(estimate, 1), formula, label: "estimated", calculatorVersion: CALCULATOR_VERSION };
}

// ---------------------------------------------------------------------------
// Training volume
// ---------------------------------------------------------------------------
export interface SetEntry {
  reps: number;
  loadKg: number;
}

/** Volume load = sum of reps x load across completed sets (kg). */
export function volumeLoad(sets: SetEntry[]): number {
  return round(sets.reduce((total, s) => total + Math.max(0, s.reps) * Math.max(0, s.loadKg), 0), 1);
}

/** Session RPE load (Foster et al., 2001): session RPE (CR-10) x duration in minutes. */
export function sessionRpeLoad(sessionRpe: number, durationMinutes: number): number {
  if (sessionRpe < 0 || sessionRpe > 10) throw new RangeError("session RPE must be between 0 and 10");
  if (durationMinutes < 0) throw new RangeError("duration must not be negative");
  return round(sessionRpe * durationMinutes, 0);
}

// ---------------------------------------------------------------------------
// Body measures
// ---------------------------------------------------------------------------
/** Body mass index (kg/m²). Shown only as context, never as a health verdict. */
export function bodyMassIndex(massKg: number, heightCm: number): number {
  if (!(massKg > 0) || !(heightCm > 0)) throw new RangeError("mass and height must be greater than 0");
  const m = heightCm / 100;
  return round(massKg / (m * m), 1);
}

/** Waist-to-height ratio. */
export function waistToHeightRatio(waistCm: number, heightCm: number): number {
  if (!(waistCm > 0) || !(heightCm > 0)) throw new RangeError("waist and height must be greater than 0");
  return round(waistCm / heightCm, 2);
}

// ---------------------------------------------------------------------------
// Trends and data sufficiency (Decision Q-08: 6 readings over 4+ weeks)
// ---------------------------------------------------------------------------
export interface Reading {
  at: Date;
  value: number;
}

export const PROJECTION_RULE = { minReadings: 6, minSpanDays: 28 } as const;

export interface SufficiencyResult {
  sufficient: boolean;
  readings: number;
  spanDays: number;
  reason?: string;
}

export function checkDataSufficiency(readings: Reading[], rule = PROJECTION_RULE): SufficiencyResult {
  const sorted = [...readings].sort((a, b) => a.at.getTime() - b.at.getTime());
  const spanDays =
    sorted.length > 1 ? (sorted[sorted.length - 1].at.getTime() - sorted[0].at.getTime()) / 86_400_000 : 0;
  if (sorted.length < rule.minReadings) {
    return { sufficient: false, readings: sorted.length, spanDays, reason: `Needs at least ${rule.minReadings} comparable readings` };
  }
  if (spanDays < rule.minSpanDays) {
    return { sufficient: false, readings: sorted.length, spanDays, reason: `Readings must cover at least ${rule.minSpanDays} days` };
  }
  return { sufficient: true, readings: sorted.length, spanDays };
}

/** Trailing moving average over the last `window` readings (sorted by date). */
export function movingAverage(readings: Reading[], window: number): Reading[] {
  if (window < 1) throw new RangeError("window must be at least 1");
  const sorted = [...readings].sort((a, b) => a.at.getTime() - b.at.getTime());
  return sorted.map((r, i) => {
    const slice = sorted.slice(Math.max(0, i - window + 1), i + 1);
    return { at: r.at, value: round(slice.reduce((s, x) => s + x.value, 0) / slice.length, 2) };
  });
}

export interface TrendResult {
  slopePerWeek: number;
  intercept: number;
  rSquared: number;
}

/** Ordinary least-squares linear trend; slope expressed per week. */
export function linearTrend(readings: Reading[]): TrendResult {
  if (readings.length < 2) throw new RangeError("at least 2 readings are needed for a trend");
  const t0 = Math.min(...readings.map((r) => r.at.getTime()));
  const xs = readings.map((r) => (r.at.getTime() - t0) / (7 * 86_400_000));
  const ys = readings.map((r) => r.value);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx === 0) throw new RangeError("readings must span more than one point in time");
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const rSquared = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy);
  return { slopePerWeek: round(slope, 4), intercept: round(intercept, 4), rSquared: round(rSquared, 3) };
}

export interface ProjectionRange {
  status: "ok" | "insufficient_data";
  reason?: string;
  horizonWeeks: number;
  conservative?: number;
  expected?: number;
  optimistic?: number;
  confidence?: "low" | "moderate" | "high";
  assumptions: string[];
  calculatorVersion: string;
}

/**
 * Projects a range (never a single promise) for a measurement if recent patterns continue.
 * Range width grows with poor fit (low R²). Returns insufficient_data when Q-08 rules fail.
 */
export function projectRange(readings: Reading[], horizonWeeks: number): ProjectionRange {
  const assumptions = [
    "Recent routine and attendance continue",
    "Measurements taken with the same method and device",
    "Food intake is not included unless the client shared it",
  ];
  const sufficiency = checkDataSufficiency(readings);
  if (!sufficiency.sufficient) {
    return { status: "insufficient_data", reason: sufficiency.reason, horizonWeeks, assumptions, calculatorVersion: CALCULATOR_VERSION };
  }
  const smoothed = movingAverage(readings, 3);
  const trend = linearTrend(smoothed);
  const last = smoothed[smoothed.length - 1].value;
  const change = trend.slopePerWeek * horizonWeeks;
  const spreadFactor = 0.5 + (1 - trend.rSquared); // 0.5–1.5 of the projected change
  const spread = Math.abs(change) * spreadFactor;
  const confidence = trend.rSquared >= 0.8 ? "high" : trend.rSquared >= 0.5 ? "moderate" : "low";
  const expected = last + change;
  const a = expected - spread;
  const b = expected + spread;
  // "conservative" = the smaller change from the latest value
  const [conservative, optimistic] = Math.abs(a - last) <= Math.abs(b - last) ? [a, b] : [b, a];
  return {
    status: "ok",
    horizonWeeks,
    conservative: round(conservative, 1),
    expected: round(expected, 1),
    optimistic: round(optimistic, 1),
    confidence,
    assumptions,
    calculatorVersion: CALCULATOR_VERSION,
  };
}

function round(value: number, dp: number): number {
  const f = 10 ** dp;
  return Math.round(value * f) / f;
}
