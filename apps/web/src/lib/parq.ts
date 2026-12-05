/**
 * PAR-Q+ recording rules (2025 PAR-Q+, PAR-Q+ Collaboration).
 *
 * The client completes the official, unaltered PAR-Q+ form on paper or PDF.
 * ClientFit OS does NOT reproduce the questions: it records the yes/no answers by
 * question number, the outcome, and a scan of the signed form. Condition and
 * medication names are never stored (Decision Q-04).
 *
 * Decision logic follows the form's own instructions:
 * - all 7 general questions NO  -> cleared
 * - any general YES, follow-up completed, all follow-up NO -> cleared
 * - any follow-up YES -> refer (further information / qualified professional / ePARmed-X+)
 * - any general YES but follow-up not completed -> pending
 */
export const PARQ_VERSION = "2025 PAR-Q+";
export const GENERAL_QUESTIONS = 7;
export const FOLLOW_UP_SECTIONS = 10;
export const VALIDITY_MONTHS = 12;

export type ParqOutcome = "cleared" | "refer" | "pending";

export interface ParqAnswers {
  general: Record<string, boolean>; // q1..q7
  followUp: Record<string, boolean>; // s1..s10, true = any YES in that section
  followUpCompleted: boolean;
}

export function parqOutcome(a: ParqAnswers): ParqOutcome {
  const generalKeys = Array.from({ length: GENERAL_QUESTIONS }, (_, i) => `q${i + 1}`);
  const missing = generalKeys.some((k) => typeof a.general[k] !== "boolean");
  if (missing) return "pending";
  const anyGeneralYes = generalKeys.some((k) => a.general[k]);
  if (!anyGeneralYes) return "cleared";
  if (!a.followUpCompleted) return "pending";
  const anyFollowUpYes = Object.values(a.followUp).some(Boolean);
  return anyFollowUpYes ? "refer" : "cleared";
}

export function validUntil(completedOn: Date): string {
  const d = new Date(completedOn);
  d.setMonth(d.getMonth() + VALIDITY_MONTHS);
  return d.toISOString().slice(0, 10);
}
