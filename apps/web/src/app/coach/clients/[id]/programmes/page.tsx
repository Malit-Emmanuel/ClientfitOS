import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { StatusBadge } from "@/components/StatusBadge";
import { card, primaryButton } from "@/components/ui";

export default async function ProgrammesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: programmes }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("programmes").select("id, title, version, status, environment, starts_on, ends_on, approved_at, created_at").eq("client_id", id).order("created_at", { ascending: false }),
  ]);
  if (!client) notFound();
  const tone = (s: string) => (s === "active" ? "green" : s === "draft" ? "amber" : "grey") as "green" | "amber" | "grey";
  return (
    <div className="flex flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="display text-5xl text-zinc-950 sm:text-6xl">Programmes</h1>
        <Link href={`/coach/clients/${id}/programmes/new`} className={primaryButton}>New programme</Link>
      </div>
      {programmes?.length ? (
        <ul className={`${card} divide-y divide-zinc-100 p-0`}>
          {programmes.map((p) => (
            <li key={p.id}>
              <Link href={`/coach/clients/${id}/programmes/${p.id}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-zinc-50">
                <div>
                  <p className="font-semibold text-zinc-900">{p.title} <span className="font-normal text-zinc-600">· version {p.version}</span></p>
                  <p className="text-sm text-zinc-700">
                    {p.environment ? `${p.environment} · ` : ""}{p.starts_on ? `from ${p.starts_on}` : "no start date"}{p.ends_on ? ` to ${p.ends_on}` : ""}
                  </p>
                </div>
                <StatusBadge tone={tone(p.status)}>{p.status}</StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-700">No programmes yet.</p>
      )}
    </div>
  );
}
