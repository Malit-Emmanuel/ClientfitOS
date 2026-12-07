/** Monthly report calculations. Dates are YYYY-MM-DD (Nairobi). */
export function monthBounds(month: string): { start: string; end: string } {
  const [y, m] = month.split("-").map(Number);
  const start = `${y}-${String(m).padStart(2, "0")}-01`;
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return { start, end: `${ny}-${String(nm).padStart(2, "0")}-01` };
}

export interface Reading {
  at: Date;
  value: number;
}

export interface Change {
  first: Reading | null; // first reading ever (baseline)
  start: Reading | null; // latest reading before the period starts (or first in period)
  end: Reading | null; // latest reading before the period ends
  changeInPeriod: number | null;
  changeSinceFirst: number | null;
  readingsInPeriod: number;
}

/** Compares readings at the start and end of a period, and against the very first reading. */
export function periodChange(readings: Reading[], periodStart: Date, periodEnd: Date): Change {
  const sorted = [...readings].sort((a, b) => a.at.getTime() - b.at.getTime());
  const before = sorted.filter((r) => r.at < periodStart);
  const inside = sorted.filter((r) => r.at >= periodStart && r.at < periodEnd);
  const upToEnd = sorted.filter((r) => r.at < periodEnd);
  const first = sorted[0] ?? null;
  const start = before[before.length - 1] ?? inside[0] ?? null;
  const end = upToEnd[upToEnd.length - 1] ?? null;
  const round = (v: number) => Math.round(v * 10) / 10;
  return {
    first,
    start,
    end,
    changeInPeriod: start && end && start !== end ? round(end.value - start.value) : null,
    changeSinceFirst: first && end && first !== end ? round(end.value - first.value) : null,
    readingsInPeriod: inside.length,
  };
}
