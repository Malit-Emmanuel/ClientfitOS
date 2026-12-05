import "server-only";
import { createClient } from "./supabase/server";
import { REQUIRED_PURPOSES, type Purpose } from "./consent";

export interface Readiness {
  consentComplete: boolean;
  missingConsents: Purpose[];
  screening: "none" | "cleared" | "refer" | "restricted" | "pending" | "expired";
  readyToTrain: boolean;
}

export async function getReadiness(clientId: string): Promise<Readiness> {
  const supabase = await createClient();
  const [{ data: consents }, { data: screenings }] = await Promise.all([
    supabase.from("consent_records").select("purpose").eq("client_id", clientId).is("withdrawn_at", null),
    supabase
      .from("screenings")
      .select("outcome, valid_until, screened_at")
      .eq("client_id", clientId)
      .order("screened_at", { ascending: false })
      .limit(1),
  ]);
  const granted = new Set((consents ?? []).map((c) => c.purpose as Purpose));
  const missingConsents = REQUIRED_PURPOSES.filter((p) => !granted.has(p));
  const latest = screenings?.[0];
  let screening: Readiness["screening"] = "none";
  if (latest) {
    const expired = latest.valid_until && latest.valid_until < new Date().toISOString().slice(0, 10);
    screening = expired ? "expired" : (latest.outcome as Readiness["screening"]);
  }
  const consentComplete = missingConsents.length === 0;
  return { consentComplete, missingConsents, screening, readyToTrain: consentComplete && (screening === "cleared" || screening === "restricted") };
}

export function ageFrom(dob: string): number {
  const d = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) age--;
  return age;
}
