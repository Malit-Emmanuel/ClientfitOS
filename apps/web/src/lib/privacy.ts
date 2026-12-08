/**
 * Privacy requests under Kenya's Data Protection (General) Regulations, 2021
 * (Legal Notice 263). Response deadlines, in days from receipt:
 *   access 7 (reg 9(4)) · correction 14 (reg 10(4)) · deletion 14 (reg 12(3))
 *   objection 14 (reg 8(3)) · export/portability 30 (reg 11(3))
 * A refused correction or export must be explained in writing within 7 days.
 */
export const REQUEST_KINDS = ["access", "correction", "export", "deletion", "objection"] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];
export const REQUEST_STATUSES = ["open", "in_progress", "completed", "rejected"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const DUE_DAYS: Record<RequestKind, number> = { access: 7, correction: 14, deletion: 14, objection: 14, export: 30 };

export const KIND_TEXT: Record<RequestKind, { label: string; hint: string; regulation: string }> = {
  access: { label: "See their data", hint: "Give the client a copy of everything held about them (use Download full record).", regulation: "Reg 9(4), 7 days, free" },
  correction: { label: "Correct their data", hint: "Fix the wrong entry. Measurements: record a correction so the original stays linked.", regulation: "Reg 10(4), 14 days" },
  export: { label: "Take their data elsewhere", hint: "Send the full record file (Download full record) in a format they can reuse.", regulation: "Reg 11(3), 30 days" },
  deletion: { label: "Delete their data", hint: "Check nothing must be kept by law first; record what was deleted and when.", regulation: "Reg 12(3), 14 days, free" },
  objection: { label: "Object to a use of their data", hint: "Stop the use they object to (e.g. AI help or photos) unless there is a strong reason to continue.", regulation: "Reg 8(3), 14 days, free" },
};

export const STATUS_TEXT: Record<RequestStatus, string> = { open: "Open", in_progress: "In progress", completed: "Completed", rejected: "Refused (reasons given)" };

const DAY = 86_400_000;

/** Due date (YYYY-MM-DD) for a request received on `receivedOn` (YYYY-MM-DD). */
export function dueDate(kind: RequestKind, receivedOn: string): string {
  return new Date(new Date(`${receivedOn}T00:00:00Z`).getTime() + DUE_DAYS[kind] * DAY).toISOString().slice(0, 10);
}

/** Whole days until the due date (negative = overdue), comparing calendar dates. */
export function daysLeft(dueOn: string, today: string): number {
  return Math.round((new Date(`${dueOn}T00:00:00Z`).getTime() - new Date(`${today}T00:00:00Z`).getTime()) / DAY);
}

export const isOpen = (status: string) => status === "open" || status === "in_progress";

export const isRequestKind = (v: unknown): v is RequestKind => typeof v === "string" && (REQUEST_KINDS as readonly string[]).includes(v);
export const isRequestStatus = (v: unknown): v is RequestStatus => typeof v === "string" && (REQUEST_STATUSES as readonly string[]).includes(v);

/** Plain-language wording for an activity-log entry. */
export const TABLE_TEXT: Record<string, string> = {
  clients: "client profile",
  consent_records: "consent",
  screenings: "PAR-Q+ screening",
  goals: "goal",
  client_equipment: "training places and equipment",
  measurements: "measurement",
  programmes: "programme",
  sessions: "session",
  wellbeing_checkins: "wellbeing check-in",
  nutrition_profiles: "food preferences",
  appointments: "appointment",
  safety_incidents: "safety incident",
  recommendations: "AI draft",
  data_requests: "privacy request",
  client_reports: "monthly report",
  evidence_sources: "evidence source",
  evidence_chunks: "evidence card",
};
export const ACTION_TEXT: Record<string, string> = { insert: "Added", update: "Changed", delete: "Deleted" };
