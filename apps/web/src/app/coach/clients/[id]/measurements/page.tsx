import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { formatValue } from "@/lib/measures";
import { CATEGORY_LABELS } from "@/lib/labels";
import { StatusBadge } from "@/components/StatusBadge";
import { card, primaryButton } from "@/components/ui";
import { confirmMeasurement } from "@/app/coach/clients/records-actions";

export default async function MeasurementsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ check?: string }> }) {
  const { id } = await params;
  const { check } = await searchParams;
  const supabase = await createClient();
  const [{ data: client }, { data: types }, { data: rows }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("measurement_types").select("code, name_en, category, canonical_unit"),
    supabase
      .from("measurements")
      .select("id, type_code, value, unit, original_value, original_unit, method, device, protocol, conditions, measured_at, quality_flag, is_current, supersedes_id")
      .eq("client_id", id)
      .order("measured_at", { ascending: false }),
  ]);
  if (!client) notFound();
  const typeMap = new Map((types ?? []).map((t) => [t.code, t]));
  const byType = new Map<string, NonNullable<typeof rows>>();
  for (const r of rows ?? []) byType.set(r.type_code, [...(byType.get(r.type_code) ?? []), r]);
  const date = (s: string) => new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Measurements and tests</h1>
        <Link href={`/coach/clients/${id}/measurements/new`} className={primaryButton}>Record</Link>
      </div>
      {check ? (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950">
          Saved, but the change from the last reading is unusually large. Please check the entry: confirm it if it is right, or correct it.
        </p>
      ) : null}
      {byType.size === 0 ? <p className="text-sm text-zinc-700">Nothing recorded yet.</p> : null}
      {[...byType.entries()].map(([code, list]) => {
        const t = typeMap.get(code);
        const current = list.filter((m) => m.is_current);
        const first = current[current.length - 1];
        const latest = current[0];
        const change = first && latest && first.id !== latest.id ? Number(latest.value) - Number(first.value) : null;
        return (
          <section key={code} className={card}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="display text-xl text-zinc-950 lg:text-2xl">{t?.name_en ?? code}</h2>
              <span className="text-xs text-zinc-600">{CATEGORY_LABELS[t?.category ?? "other"]}</span>
            </div>
            {latest ? (
              <p className="mt-1 text-sm text-zinc-800">
                Latest <strong>{formatValue(Number(latest.value), latest.unit)}</strong>
                {change !== null ? ` · ${change > 0 ? "+" : ""}${formatValue(change, latest.unit)} since first reading (${date(first.measured_at)})` : ""}
              </p>
            ) : null}
            <ul className="mt-3 divide-y divide-zinc-100 text-sm">
              {list.map((m) => (
                <li key={m.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${m.is_current ? "" : "text-zinc-600 line-through decoration-zinc-400"}`}>
                  <div>
                    <span className="font-medium">{formatValue(Number(m.value), m.unit)}</span>
                    {m.original_unit ? <span className="text-zinc-600"> (entered as {m.original_value} {m.original_unit})</span> : null}
                    <span className="text-zinc-600"> · {date(m.measured_at)}</span>
                    {[m.method, m.device, m.protocol, m.conditions].filter(Boolean).length ? (
                      <span className="block text-xs text-zinc-600">{[m.method, m.device, m.protocol, m.conditions].filter(Boolean).join(" · ")}</span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    {!m.is_current ? <StatusBadge tone="grey">Replaced by a correction</StatusBadge> : null}
                    {m.is_current && m.quality_flag === "needs_verification" ? (
                      <>
                        <StatusBadge tone="amber">Check this entry</StatusBadge>
                        <form action={confirmMeasurement}>
                          <input type="hidden" name="measurement_id" value={m.id} />
                          <input type="hidden" name="client_id" value={id} />
                          <button type="submit" className="text-sm text-orange-800 underline">It&apos;s correct</button>
                        </form>
                      </>
                    ) : null}
                    {m.is_current ? (
                      <Link href={`/coach/clients/${id}/measurements/new?type=${code}&supersedes=${m.id}`} className="text-sm text-orange-800 underline">Correct</Link>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
