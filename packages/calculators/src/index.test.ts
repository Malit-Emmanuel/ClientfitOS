import { describe, expect, it } from "vitest";
import {
  bodyMassIndex,
  checkDataSufficiency,
  estimateOneRepMax,
  kgToLb,
  lbToKg,
  linearTrend,
  movingAverage,
  projectRange,
  sessionRpeLoad,
  volumeLoad,
  waistToHeightRatio,
  type Reading,
} from "./index";

const day = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000);

describe("units", () => {
  it("round-trips kg and lb", () => {
    expect(lbToKg(220.462)).toBeCloseTo(100, 2);
    expect(kgToLb(lbToKg(150))).toBeCloseTo(150, 9);
  });
});

describe("estimateOneRepMax", () => {
  it("returns the load itself for a single rep", () => {
    expect(estimateOneRepMax(100, 1).estimateKg).toBe(100);
  });
  it("matches Epley and Brzycki for 100 kg x 5", () => {
    expect(estimateOneRepMax(100, 5, "epley").estimateKg).toBe(116.7);
    expect(estimateOneRepMax(100, 5, "brzycki").estimateKg).toBe(112.5);
  });
  it("is always labelled as an estimate", () => {
    expect(estimateOneRepMax(60, 8).label).toBe("estimated");
  });
  it("refuses unreliable or invalid inputs", () => {
    expect(() => estimateOneRepMax(100, 15)).toThrow(RangeError);
    expect(() => estimateOneRepMax(0, 5)).toThrow(RangeError);
    expect(() => estimateOneRepMax(100, 2.5)).toThrow(RangeError);
  });
});

describe("load and body measures", () => {
  it("sums volume load", () => {
    expect(volumeLoad([{ reps: 10, loadKg: 50 }, { reps: 8, loadKg: 55 }])).toBe(940);
  });
  it("computes session RPE load", () => {
    expect(sessionRpeLoad(7, 60)).toBe(420);
    expect(() => sessionRpeLoad(11, 60)).toThrow(RangeError);
  });
  it("computes BMI and waist-to-height", () => {
    expect(bodyMassIndex(80, 180)).toBe(24.7);
    expect(waistToHeightRatio(90, 180)).toBe(0.5);
  });
});

describe("data sufficiency (Q-08)", () => {
  it("rejects fewer than 6 readings", () => {
    const r: Reading[] = [0, 7, 14, 21, 28].map((d) => ({ at: day(d), value: 80 }));
    expect(checkDataSufficiency(r).sufficient).toBe(false);
  });
  it("rejects readings spanning under 28 days", () => {
    const r: Reading[] = [0, 3, 6, 9, 12, 15].map((d) => ({ at: day(d), value: 80 }));
    expect(checkDataSufficiency(r).sufficient).toBe(false);
  });
  it("accepts 6 readings over 4+ weeks", () => {
    const r: Reading[] = [0, 7, 14, 21, 28, 35].map((d) => ({ at: day(d), value: 80 }));
    expect(checkDataSufficiency(r).sufficient).toBe(true);
  });
});

describe("trends and projections", () => {
  const steady: Reading[] = [0, 7, 14, 21, 28, 35].map((d, i) => ({ at: day(d), value: 90 - i * 0.5 }));

  it("computes a moving average", () => {
    expect(movingAverage(steady, 3)[2].value).toBe(89.5);
  });
  it("fits a perfect weekly trend", () => {
    const t = linearTrend(steady);
    expect(t.slopePerWeek).toBeCloseTo(-0.5, 4);
    expect(t.rSquared).toBe(1);
  });
  it("returns a range, never a single number", () => {
    const p = projectRange(steady, 8);
    expect(p.status).toBe("ok");
    expect(p.conservative).toBeDefined();
    expect(p.optimistic).toBeDefined();
    expect(p.conservative).not.toBe(p.optimistic);
    expect(p.expected!).toBeLessThan(steady[steady.length - 1].value);
  });
  it("refuses to project with insufficient data", () => {
    const p = projectRange(steady.slice(0, 4), 8);
    expect(p.status).toBe("insufficient_data");
    expect(p.expected).toBeUndefined();
  });
});
