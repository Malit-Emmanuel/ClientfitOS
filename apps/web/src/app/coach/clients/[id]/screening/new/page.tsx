import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ScreeningForm } from "./ScreeningForm";
import { ParqInstructions } from "./ParqInstructions";

export default async function NewScreeningPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: digital }] = await Promise.all([
    supabase.from("clients").select("id, preferred_name").eq("id", id).maybeSingle(),
    supabase.from("questionnaire_versions").select("id, version_label").eq("instrument", "PAR-Q+").eq("enabled", true).maybeSingle(),
  ]);
  if (!client) notFound();
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Record PAR-Q+</h1>
      {digital ? (
        <Link href={`/coach/clients/${id}/screening/digital`} className="rounded-xl border-2 border-orange-700 bg-orange-50 p-4 text-sm font-semibold text-orange-900">
          Fill in the digital {digital.version_label} with {client.preferred_name} →
        </Link>
      ) : null}
      <ParqInstructions name={client.preferred_name} />
      <ScreeningForm clientId={id} />
    </div>
  );
}
