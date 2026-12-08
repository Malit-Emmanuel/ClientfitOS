import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getReadiness, ageFrom } from "@/lib/clients";
import { StatusBadge, screeningBadge } from "@/components/StatusBadge";
import { primaryButton } from "@/components/ui";

export default async function ClientsPage() {
  const supabase = await createClient();
  const { data: clients } = await supabase
    .from("clients")
    .select("id, preferred_name, full_name, date_of_birth, status, preferred_language")
    .order("preferred_name");
  const readiness = await Promise.all((clients ?? []).map((c) => getReadiness(c.id)));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="display text-5xl text-zinc-950 sm:text-6xl">Clients</h1>
        <Link href="/coach/clients/new" className={primaryButton}>Add client</Link>
      </div>
      {clients?.length ? (
        <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
          {clients.map((c, i) => {
            const r = readiness[i];
            return (
              <li key={c.id}>
                <Link href={`/coach/clients/${c.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-50">
                  <div>
                    <p className="font-semibold text-zinc-900">{c.preferred_name}</p>
                    <p className="text-sm text-zinc-600">
                      {c.full_name ? `${c.full_name} · ` : ""}{ageFrom(c.date_of_birth)} yrs · {c.preferred_language === "sw" ? "Kiswahili" : "English"}
                      {c.status !== "active" ? ` · ${c.status}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {r.consentComplete ? <StatusBadge tone="green">Consent recorded</StatusBadge> : <StatusBadge tone="amber">Consent needed</StatusBadge>}
                    {screeningBadge(r.screening)}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-sm text-zinc-600">
          No clients yet. Use synthetic test clients only until the legal review is done.
        </p>
      )}
    </div>
  );
}
