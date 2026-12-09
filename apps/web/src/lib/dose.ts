/** Reads the numbers typed for an exercise, allowing common units ("60s", "2 km", "1:30", "60kg"). */

export type DoseField = "sets" | "durationMin" | "distanceM" | "loadKg" | "restS";
export type Parsed = { ok: true; value: number | null } | { ok: false; message: string };

const clean = (v: string) => v.trim().toLowerCase().replace(",", ".").replace(/\s+/g, "");
const num = (v: string) => (/^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN);

function toNumber(field: DoseField, raw: string): number {
  const v = clean(raw);
  switch (field) {
    case "sets":
      return num(v.replace(/(sets?|x)$/, ""));
    case "loadKg":
      return num(v.replace(/(kgs?|kilos?)$/, ""));
    case "distanceM": {
      if (/km$/.test(v)) return num(v.replace(/km$/, "")) * 1000;
      return num(v.replace(/(m|metres?|meters?)$/, ""));
    }
    case "durationMin": {
      const mmss = v.match(/^(\d+):([0-5]\d)$/);
      if (mmss) return Number(mmss[1]) + Number(mmss[2]) / 60;
      if (/(s|sec|secs|seconds?)$/.test(v) && !/mins?$/.test(v)) return num(v.replace(/(s|sec|secs|seconds?)$/, "")) / 60;
      return num(v.replace(/(m|min|mins|minutes?)$/, ""));
    }
    case "restS": {
      const mmss = v.match(/^(\d+):([0-5]\d)$/);
      if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2]);
      if (/(m|min|mins|minutes?)$/.test(v)) return num(v.replace(/(m|min|mins|minutes?)$/, "")) * 60;
      return num(v.replace(/(s|sec|secs|seconds?)$/, ""));
    }
  }
}

const RULES: Record<DoseField, { lo: number; hi: number; whole: boolean; say: string }> = {
  sets: { lo: 1, hi: 20, whole: true, say: "Sets must be a whole number from 1 to 20, e.g. 3." },
  loadKg: { lo: 0, hi: 500, whole: false, say: "Weight must be a number of kg up to 500, e.g. 60." },
  distanceM: { lo: 1, hi: 100000, whole: false, say: "Distance must be in metres, e.g. 2000 (or type 2km)." },
  durationMin: { lo: 0, hi: 300, whole: false, say: "Minutes must be a number up to 300, e.g. 10." },
  restS: { lo: 0, hi: 900, whole: false, say: "Rest must be in seconds up to 900, e.g. 90 (or type 1:30)." },
};

export function parseDose(field: DoseField, raw: string): Parsed {
  if (raw.trim() === "") return { ok: true, value: null };
  const n = toNumber(field, raw);
  const r = RULES[field];
  if (!Number.isFinite(n) || n < r.lo || n > r.hi || (r.whole && !Number.isInteger(n))) return { ok: false, message: r.say };
  return { ok: true, value: field === "distanceM" || field === "restS" ? Math.round(n) : Math.round(n * 100) / 100 };
}
