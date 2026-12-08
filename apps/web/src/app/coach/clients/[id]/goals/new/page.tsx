import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { GoalForm } from "./GoalForm";

export default async function NewGoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle();
  if (!client) notFound();
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-5xl text-zinc-950 sm:text-6xl">Add a goal</h1>
      <p className="text-sm text-zinc-700">Agree the goal with {client.preferred_name}. Progress, consistency and function count as much as weight or appearance.</p>
      <GoalForm clientId={id} />
    </div>
  );
}
