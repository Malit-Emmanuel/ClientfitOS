import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EquipmentForm } from "./EquipmentForm";

export default async function EquipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: rows }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("client_equipment").select("environment, equipment, space_notes").eq("client_id", id),
  ]);
  if (!client) notFound();
  const current = Object.fromEntries((rows ?? []).map((r) => [r.environment, { equipment: r.equipment as string[], notes: r.space_notes as string | null }]));
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-5xl text-zinc-950 sm:text-6xl">Where {client.preferred_name} trains</h1>
      <p className="text-sm text-zinc-700">Programmes will only suggest exercises that fit the equipment ticked here.</p>
      <EquipmentForm clientId={id} current={current} />
    </div>
  );
}
