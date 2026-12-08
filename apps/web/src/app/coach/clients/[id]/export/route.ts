import { NextResponse } from "next/server";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Every table that holds this client's data. Row-level security still decides what comes back.
const CLIENT_TABLES = [
  "consent_records",
  "screenings",
  "goals",
  "client_equipment",
  "measurements",
  "programmes",
  "sessions",
  "wellbeing_checkins",
  "nutrition_profiles",
  "appointments",
  "safety_incidents",
  "recommendations",
  "client_reports",
  "data_requests",
] as const;

/**
 * Full record of one client as a JSON file: for access requests (reg 9) and
 * data portability (reg 11). Never cached.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const coach = await requireCoach();
  const { id } = await params;
  const supabase = await createClient();

  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) return NextResponse.json({ error: "Client not found" }, { status: 404 });

  const results = await Promise.all(CLIENT_TABLES.map((t) => supabase.from(t).select("*").eq("client_id", id)));
  const failed = CLIENT_TABLES.filter((_, i) => results[i].error);
  if (failed.length) return NextResponse.json({ error: `Could not read: ${failed.join(", ")}` }, { status: 500 });
  const tables = Object.fromEntries(CLIENT_TABLES.map((t, i) => [t, results[i].data ?? []]));

  const programmeIds = (tables.programmes as { id: string }[]).map((p) => p.id);
  const sessionIds = (tables.sessions as { id: string }[]).map((s) => s.id);
  const [items, sets] = await Promise.all([
    programmeIds.length ? supabase.from("programme_items").select("*").in("programme_id", programmeIds) : { data: [], error: null },
    sessionIds.length ? supabase.from("set_logs").select("*").in("session_id", sessionIds) : { data: [], error: null },
  ]);
  if (items.error || sets.error) return NextResponse.json({ error: "Could not read programme items or set logs" }, { status: 500 });

  const now = new Date();
  const body = {
    about: {
      export_of: "ClientFit OS client record",
      exported_at: now.toISOString(),
      exported_by: coach.displayName ?? coach.email ?? coach.userId,
      organisation: coach.organisationName,
      note:
        "Everything ClientFit OS holds about this client. Signed form scans are listed by their storage path (evidence_path, form_path) and are provided separately. The activity log records who changed what, never the content, and is not included.",
    },
    client,
    ...tables,
    programme_items: items.data ?? [],
    set_logs: sets.data ?? [],
  };

  const safeName = String(client.preferred_name ?? "client").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "client";
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="clientfit-${safeName}-${now.toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
