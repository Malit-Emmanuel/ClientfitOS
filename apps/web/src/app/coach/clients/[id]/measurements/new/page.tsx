import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getReadiness } from "@/lib/clients";
import { MeasurementForm, type MeasureType } from "./MeasurementForm";

export default async function NewMeasurementPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string; supersedes?: string }>;
}) {
  const { id } = await params;
  const { type, supersedes } = await searchParams;
  const supabase = await createClient();
  const [{ data: client }, { data: types }, readiness] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("measurement_types").select("code, name_en, name_sw, category, canonical_unit").order("category"),
    getReadiness(id),
  ]);
  if (!client) notFound();

  let correcting: { id: string; label: string } | null = null;
  if (supersedes) {
    const { data: old } = await supabase.from("measurements").select("id, type_code, value, unit, measured_at").eq("id", supersedes).eq("client_id", id).maybeSingle();
    if (old) correcting = { id: old.id, label: `${old.value} ${old.unit} on ${new Date(old.measured_at).toLocaleDateString("en-GB")}` };
  }

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <Link href={`/coach/clients/${id}/measurements`} className="text-sm text-orange-800 underline">← {client.preferred_name}&apos;s measurements</Link>
      <h1 className="display text-5xl text-zinc-950 sm:text-6xl">{correcting ? "Correct a measurement" : "Record a measurement or test"}</h1>
      {correcting ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Correcting {correcting.label}. The original stays in the history, marked as replaced.
        </p>
      ) : null}
      {!readiness.readyToTrain ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Physical tests (strength, aerobic, mobility, balance) need a valid PAR-Q+ clearance first. Body measurements can be recorded now.
        </p>
      ) : null}
      <MeasurementForm clientId={id} types={(types ?? []) as MeasureType[]} defaultType={type} supersedesId={correcting?.id} />
    </div>
  );
}
