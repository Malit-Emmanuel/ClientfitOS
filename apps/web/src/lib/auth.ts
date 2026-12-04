import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export type Role = "owner" | "coach" | "client" | null;

export interface CoachContext {
  userId: string;
  email: string | undefined;
  displayName: string | null;
  role: Role;
  organisationName: string | null;
}

/**
 * Data Access Layer: every coach page calls this first.
 * - not signed in            -> /login
 * - signed in, no role yet   -> /pending (open sign-up, awaiting approval)
 * - coach/owner without MFA  -> /mfa
 * The database enforces the same rules through row-level security.
 */
export async function requireCoach(): Promise<CoachContext> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name, organisation_id")
    .eq("id", user.id)
    .maybeSingle();

  const role = (profile?.role ?? null) as Role;
  if (role !== "owner" && role !== "coach") redirect("/pending");

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") redirect("/mfa");

  const { data: org } = await supabase
    .from("organisations")
    .select("name")
    .eq("id", profile!.organisation_id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email,
    displayName: profile?.display_name ?? null,
    role,
    organisationName: org?.name ?? null,
  };
}
