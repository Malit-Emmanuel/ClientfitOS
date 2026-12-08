import { describe, expect, it } from "vitest";
import { daysLeft, dueDate, isOpen, isRequestKind } from "./privacy";

describe("privacy request deadlines", () => {
  it("gives 7 days for access and 30 for export", () => {
    expect(dueDate("access", "2026-12-08")).toBe("2026-12-15");
    expect(dueDate("export", "2026-12-08")).toBe("2027-01-07");
  });
  it("gives 14 days for correction, deletion and objection", () => {
    for (const k of ["correction", "deletion", "objection"] as const) expect(dueDate(k, "2026-12-20")).toBe("2027-01-03");
  });
  it("counts days left, negative when overdue", () => {
    expect(daysLeft("2026-12-15", "2026-12-08")).toBe(7);
    expect(daysLeft("2026-12-15", "2026-12-15")).toBe(0);
    expect(daysLeft("2026-12-15", "2026-12-17")).toBe(-2);
  });
  it("treats open and in-progress as still open", () => {
    expect(isOpen("open")).toBe(true);
    expect(isOpen("in_progress")).toBe(true);
    expect(isOpen("completed")).toBe(false);
  });
  it("only accepts known request kinds", () => {
    expect(isRequestKind("deletion")).toBe(true);
    expect(isRequestKind("delete_everything")).toBe(false);
  });
});
