import { describe, expect, it } from "vitest";
import { groupEvents } from "./group";

const row = (fingerprint: string, kind: string, occurred_at: string, status = "new") => ({
  occurred_at, source: "web", kind, route: "/coach", message: "m", fingerprint, status,
});

describe("groupEvents", () => {
  it("counts repeats and keeps the newest time", () => {
    const g = groupEvents([row("aaaaaaaa", "slow", "2026-12-16T10:00:00Z"), row("aaaaaaaa", "slow", "2026-12-15T10:00:00Z")]);
    expect(g).toHaveLength(1);
    expect(g[0].count).toBe(2);
    expect(g[0].lastSeen).toBe("2026-12-16T10:00:00Z");
  });
  it("lists errors first, then by how often they happen", () => {
    const g = groupEvents([
      row("bbbbbbbb", "slow", "2026-12-16T10:00:00Z"),
      row("bbbbbbbb", "slow", "2026-12-16T09:00:00Z"),
      row("cccccccc", "error", "2026-12-16T08:00:00Z"),
    ]);
    expect(g.map((x) => x.fingerprint)).toEqual(["cccccccc", "bbbbbbbb"]);
  });
  it("a problem with any new row counts as new", () => {
    const g = groupEvents([row("dddddddd", "error", "2026-12-16T10:00:00Z", "triaged"), row("dddddddd", "error", "2026-12-16T09:00:00Z", "new")]);
    expect(g[0].status).toBe("new");
  });
});
