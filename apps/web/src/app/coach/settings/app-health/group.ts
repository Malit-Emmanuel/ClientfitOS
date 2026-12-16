export interface EventRow {
  occurred_at: string;
  source: string;
  kind: string;
  route: string | null;
  message: string;
  fingerprint: string | null;
  status: string;
}

export interface EventGroup {
  fingerprint: string;
  source: string;
  kind: string;
  route: string | null;
  message: string;
  status: string;
  count: number;
  lastSeen: string;
}

/** One line per problem: rows with the same fingerprint are counted together (rows arrive newest first). */
export function groupEvents(rows: EventRow[]): EventGroup[] {
  const groups = new Map<string, EventGroup>();
  for (const r of rows) {
    const key = r.fingerprint ?? `${r.kind}|${r.occurred_at}`;
    const g = groups.get(key);
    if (g) {
      g.count += 1;
      if (g.status !== "new" && r.status === "new") g.status = "new";
    } else {
      groups.set(key, { fingerprint: key, source: r.source, kind: r.kind, route: r.route, message: r.message, status: r.status, count: 1, lastSeen: r.occurred_at });
    }
  }
  return [...groups.values()].sort((a, b) => (a.kind === "error" ? 0 : 1) - (b.kind === "error" ? 0 : 1) || b.count - a.count);
}

/** ISO time `days` days before now (kept out of render so React stays pure). */
export function daysAgoIso(days: number, now: number = Date.now()): string {
  return new Date(now - days * 24 * 3600 * 1000).toISOString();
}
