"use server";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { CONSENT_VERSION, OPTIONAL_PURPOSES, REQUIRED_PURPOSES, type Purpose } from "@/lib/consent";
import { PARQ_VERSION, parqOutcome, validUntil } from "@/lib/parq";
import { createClient } from "@/lib/supabase/server";
import { ageFrom } from "@/lib/clients";

const text = (v: FormDataEntryValue | null, max = 500) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s.slice(0, max) : null;
};

export type FormState = { error?: string } | undefined;

export async function createClientRecord(_prev: FormState, form: FormData): Promise<FormState> {
  await requireCoach();
  const supabase = await createClient();
  const preferredName = text(form.get("preferred_name"), 80);
  const dob = text(form.get("date_of_birth"), 10);
  if (!preferredName) return { error: "Enter the name the client likes to be called." };
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return { error: "Enter a valid date of birth." };
  if (ageFrom(dob) < 18) return { error: "ClientFit OS currently supports adults (18+) only." };
  if (ageFrom(dob) > 110) return { error: "Check the date of birth." };

  const { data: profile } = await supabase.from("profiles").select("organisation_id").maybeSingle();
  const sex = text(form.get("sex"), 20);
  // The id is generated here and the insert returns nothing: the client only becomes
  // readable once the creator's coach assignment exists (added by a database trigger).
  const id = crypto.randomUUID();
  const { error } = await supabase
    .from("clients")
    .insert({
      id,
      organisation_id: profile?.organisation_id,
      preferred_name: preferredName,
      full_name: text(form.get("full_name"), 120),
      date_of_birth: dob,
      sex: sex && ["female", "male", "prefer_not_to_say"].includes(sex) ? sex : null,
      phone: text(form.get("phone"), 30),
      email: text(form.get("email"), 120),
      preferred_language: form.get("preferred_language") === "sw" ? "sw" : "en",
      emergency_contact_name: text(form.get("emergency_contact_name"), 120),
      emergency_contact_phone: text(form.get("emergency_contact_phone"), 30),
      training_history: text(form.get("training_history"), 2000),
      schedule_notes: text(form.get("schedule_notes"), 1000),
      coaching_style_notes: text(form.get("coaching_style_notes"), 1000),
    });
  if (error) return { error: "The client could not be saved. Please try again." };
  redirect(`/coach/clients/${id}`);
}

export async function recordConsent(input: {
  clientId: string;
  language: "en" | "sw";
  method: "in_person_paper" | "in_person_digital";
  purposes: Purpose[];
  evidencePath: string | null;
}): Promise<{ error?: string }> {
  await requireCoach();
  const allowed = new Set<Purpose>([...REQUIRED_PURPOSES, ...OPTIONAL_PURPOSES]);
  const purposes = input.purposes.filter((p) => allowed.has(p));
  if (purposes.length === 0) return { error: "Tick at least one item the client agreed to." };
  if (input.evidencePath && !input.evidencePath.startsWith(`${input.clientId}/consent/`)) {
    return { error: "The uploaded file is not linked to this client." };
  }
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { error } = await supabase.from("consent_records").insert(
    purposes.map((purpose) => ({
      client_id: input.clientId,
      purpose,
      notice_version: CONSENT_VERSION,
      language: input.language,
      method: input.method,
      granted_at: now,
      evidence_path: input.evidencePath,
    })),
  );
  if (error) return { error: "Consent could not be saved. Please try again." };
  return {};
}

export async function withdrawConsent(form: FormData) {
  await requireCoach();
  const id = text(form.get("consent_id"), 40);
  const clientId = text(form.get("client_id"), 40);
  if (!id || !clientId) return;
  const supabase = await createClient();
  await supabase.from("consent_records").update({ withdrawn_at: new Date().toISOString() }).eq("id", id).is("withdrawn_at", null);
  redirect(`/coach/clients/${clientId}`);
}

export async function recordScreening(input: {
  clientId: string;
  completedOn: string;
  general: Record<string, boolean>;
  followUpCompleted: boolean;
  followUp: Record<string, boolean>;
  conditionsPresent?: Record<string, boolean>;
  restrictions: string | null;
  overrideToRestricted: boolean;
  overrideReason: string | null;
  formPath: string | null;
}): Promise<{ error?: string }> {
  await requireCoach();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.completedOn)) return { error: "Enter the date the form was completed." };
  if (input.formPath && !input.formPath.startsWith(`${input.clientId}/screening/`)) {
    return { error: "The uploaded file is not linked to this client." };
  }
  const general = Object.fromEntries(Object.entries(input.general).filter(([k, v]) => /^q[1-7]$/.test(k) && typeof v === "boolean"));
  const followUp = Object.fromEntries(Object.entries(input.followUp).filter(([k, v]) => /^s([1-9]|10)$/.test(k) && typeof v === "boolean"));
  const conditionsPresent = Object.fromEntries(
    Object.entries(input.conditionsPresent ?? {}).filter(([k, v]) => /^s([1-9]|10)$/.test(k) && typeof v === "boolean"),
  );
  const computed = parqOutcome({ general, followUp, followUpCompleted: input.followUpCompleted });
  if (input.overrideToRestricted && !input.overrideReason?.trim()) {
    return { error: "Say why you are marking this client as restricted." };
  }
  const outcome = input.overrideToRestricted ? "restricted" : computed;

  const supabase = await createClient();
  const { error } = await supabase.from("screenings").insert({
    client_id: input.clientId,
    instrument: "PAR-Q+",
    instrument_version: PARQ_VERSION,
    answers: { general, follow_up: followUp, conditions_present: conditionsPresent },
    completion_method: "paper",
    follow_up_completed: input.followUpCompleted,
    outcome,
    outcome_overridden: input.overrideToRestricted,
    override_reason: input.overrideToRestricted ? input.overrideReason?.trim().slice(0, 500) : null,
    restrictions: input.restrictions?.trim().slice(0, 1000) || null,
    referral_status: outcome === "refer" ? "referral_needed" : null,
    screened_at: new Date(`${input.completedOn}T12:00:00Z`).toISOString(),
    valid_until: validUntil(new Date(`${input.completedOn}T12:00:00Z`)),
    form_path: input.formPath,
  });
  if (error) return { error: "Screening could not be saved. Please try again." };
  return {};
}

export async function recordDigitalScreening(input: {
  clientId: string;
  versionId: string;
  general: Record<string, boolean>;
  conditionsPresent: Record<string, boolean>;
  items: Record<string, boolean>;
  signaturePath: string;
  signedName: string;
}): Promise<{ error?: string }> {
  await requireCoach();
  if (!input.signaturePath.startsWith(`${input.clientId}/screening/`)) return { error: "The signature is not linked to this client." };
  const supabase = await createClient();
  const { data: version } = await supabase
    .from("questionnaire_versions")
    .select("id, version_label, content, enabled, status")
    .eq("id", input.versionId)
    .maybeSingle();
  if (!version || !version.enabled || version.status !== "locked") return { error: "The digital PAR-Q+ is not switched on." };

  const { emptyContent, digitalOutcome } = await import("@/lib/questionnaire");
  const content = { ...emptyContent(), ...(version.content as object) };
  const bool = (r: Record<string, boolean>) => Object.fromEntries(Object.entries(r).filter(([k, v]) => /^[a-z0-9]{1,6}$/.test(k) && typeof v === "boolean"));
  const general = bool(input.general);
  const conditionsPresent = bool(input.conditionsPresent);
  const items = bool(input.items);
  const result = digitalOutcome(content, { general, conditionsPresent, items });
  if (!result.complete) return { error: "Some questions are still unanswered." };

  const now = new Date();
  const { error } = await supabase.from("screenings").insert({
    client_id: input.clientId,
    instrument: "PAR-Q+",
    instrument_version: version.version_label,
    questionnaire_version_id: version.id,
    completion_method: "digital",
    answers: { general, follow_up: result.followUp, conditions_present: conditionsPresent, items, signed_name: input.signedName.slice(0, 120) },
    follow_up_completed: Object.values(general).some(Boolean),
    outcome: result.outcome,
    referral_status: result.outcome === "refer" ? "referral_needed" : null,
    screened_at: now.toISOString(),
    valid_until: validUntil(now),
    signature_path: input.signaturePath,
  });
  if (error) return { error: "Screening could not be saved." };
  return {};
}
