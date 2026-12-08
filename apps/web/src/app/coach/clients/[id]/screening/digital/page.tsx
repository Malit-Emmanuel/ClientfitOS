import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { emptyContent, type QuestionnaireContent } from "@/lib/questionnaire";
import { DigitalParq } from "./DigitalParq";

export default async function DigitalScreeningPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: version }] = await Promise.all([
    supabase.from("clients").select("preferred_name, full_name").eq("id", id).maybeSingle(),
    supabase.from("questionnaire_versions").select("id, version_label, content").eq("instrument", "PAR-Q+").eq("enabled", true).maybeSingle(),
  ]);
  if (!client) notFound();
  if (!version) {
    return (
      <div className="flex max-w-2xl flex-col gap-4">
        <Link href={`/coach/clients/${id}/screening/new`} className="text-sm text-orange-800 underline">← Record PAR-Q+</Link>
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          The digital PAR-Q+ is switched off. It becomes available once the official wording is loaded and locked and permission is recorded in
          Settings → Digital PAR-Q+. Use the paper form for now.
        </p>
      </div>
    );
  }
  const content: QuestionnaireContent = { ...emptyContent(), ...(version.content as Partial<QuestionnaireContent>) };
  return (
    <div className="flex max-w-2xl flex-col gap-4">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">{version.version_label}</h1>
      <p className="text-sm text-zinc-700">Hand the device to {client.preferred_name}. They answer and sign; you review the result together.</p>
      <DigitalParq clientId={id} versionId={version.id} clientName={client.full_name ?? client.preferred_name} content={content} />
    </div>
  );
}
