import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GOAL_LABELS } from "@/lib/labels";
import { NewProgrammeForm } from "./NewProgrammeForm";

export default async function NewProgrammePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: goals }, { data: envs }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("goals").select("id, goal_type, description").eq("client_id", id).eq("status", "active"),
    supabase.from("client_equipment").select("environment").eq("client_id", id),
  ]);
  if (!client) notFound();
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <Link href={`/coach/clients/${id}/programmes`} className="text-sm text-orange-800 underline">← Programmes</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">New programme for {client.preferred_name}</h1>
      <NewProgrammeForm
        clientId={id}
        goals={(goals ?? []).map((g) => ({ id: g.id, label: `${GOAL_LABELS[g.goal_type] ?? g.goal_type}${g.description ? ` — ${g.description}` : ""}` }))}
        environments={(envs ?? []).map((e) => e.environment as string)}
      />
    </div>
  );
}
