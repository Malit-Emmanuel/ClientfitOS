import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { NutritionForm } from "./NutritionForm";

export default async function NutritionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: profile }, { count: consent }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("nutrition_profiles").select("*").eq("client_id", id).maybeSingle(),
    supabase.from("consent_records").select("id", { count: "exact", head: true }).eq("client_id", id).eq("purpose", "nutrition").is("withdrawn_at", null),
  ]);
  if (!client) notFound();
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-5xl text-zinc-950 sm:text-6xl">Food preferences and habits</h1>
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-800">
        <p>Food information is always optional. Coaching continues fully whatever the client chooses to share. Record only what they volunteer.</p>
        <p className="mt-1">No calorie targets, diets or meal plans are set here. Individual meal plans need a qualified nutritionist.</p>
      </div>
      {!consent ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
          {client.preferred_name} hasn&apos;t agreed to share food information. Only &ldquo;Level 0 — nothing shared&rdquo; can be chosen until the optional food consent is recorded.
        </p>
      ) : null}
      <NutritionForm clientId={id} hasConsent={!!consent} profile={profile} />
    </div>
  );
}
