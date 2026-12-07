/**
 * Calendar helpers. Stage 1 runs in Kenya (Africa/Nairobi, UTC+3 all year, no
 * daylight saving), so local times are converted with a fixed offset.
 */
export const OFFSET_HOURS = 3;
const H = 3_600_000;
const D = 86_400_000;

/** "2026-12-07" + "14:30" (Nairobi) -> Date */
export function fromLocal(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+03:00`);
}

/** Date -> { date: "YYYY-MM-DD", time: "HH:MM" } in Nairobi time */
export function toLocal(d: Date): { date: string; time: string } {
  const shifted = new Date(d.getTime() + OFFSET_HOURS * H);
  const iso = shifted.toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) };
}

/** Monday (YYYY-MM-DD, Nairobi) of the week containing `date` (YYYY-MM-DD). */
export function weekStart(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(d.getTime() - dow * D).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + days * D).toISOString().slice(0, 10);
}

export interface Slot {
  id?: string;
  startsAt: Date;
  endsAt: Date;
}

/** Appointments that overlap [start, end), ignoring `ignoreId`. Touching edges don't overlap. */
export function overlaps(existing: Slot[], start: Date, end: Date, ignoreId?: string): Slot[] {
  return existing.filter((s) => s.id !== ignoreId && s.startsAt < end && start < s.endsAt);
}

/** Start times for a weekly repeat (including the first). */
export function weeklyRepeats(first: Date, count: number): Date[] {
  return Array.from({ length: Math.max(1, Math.min(count, 26)) }, (_, i) => new Date(first.getTime() + i * 7 * D));
}
