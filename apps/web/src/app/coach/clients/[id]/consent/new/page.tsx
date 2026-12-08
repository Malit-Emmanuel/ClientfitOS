import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ConsentForm } from "./ConsentForm";

export default async function NewConsentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("id, preferred_name, preferred_language").eq("id", id).maybeSingle();
  if (!client) notFound();
  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Record consent</h1>
      <p className="text-sm text-zinc-600">
        Go through the printed form with {client.preferred_name}. Tick exactly what they agreed to and signed, then upload a photo or scan of the signed form.
      </p>
      <ConsentForm clientId={id} defaultLanguage={client.preferred_language === "sw" ? "sw" : "en"} />
    </div>
  );
}
