import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toLocal } from "@/lib/calendar";
import { StatusBadge } from "@/components/StatusBadge";
import { card, field, label, primaryButton } from "@/components/ui";
import { createReport } from "@/app/coach/clients/report-actions";

export default async function ReportsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: reports }] = await Promise.all([
    supabase.from("clients").select("preferred_name, preferred_language").eq("id", id).maybeSingle(),
    supabase.from("client_reports").select("id, period_start, language, status, updated_at").eq("client_id", id).order("period_start", { ascending: false }),
  ]);
  if (!client) notFound();
  const today = toLocal(new Date()).date;
  const thisMonth = today.slice(0, 7);
  const [y, m] = thisMonth.split("-").map(Number);
  const lastMonth = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const monthName = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });

  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Monthly reports</h1>
      <form action={createReport} className={`${card} grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end`}>
        <input type="hidden" name="client_id" value={id} />
        <div>
          <label htmlFor="month" className={label}>Month</label>
          <input id="month" name="month" type="month" defaultValue={today.slice(8) <= "07" ? lastMonth : thisMonth} max={thisMonth} className={field} />
        </div>
        <div>
          <label htmlFor="language" className={label}>Language</label>
          <select id="language" name="language" defaultValue={client.preferred_language} className={field}>
            <option value="en">English</option>
            <option value="sw">Kiswahili</option>
          </select>
        </div>
        <button type="submit" className={primaryButton}>Create report</button>
      </form>
      {reports?.length ? (
        <ul className={`${card} divide-y divide-zinc-100 p-0`}>
          {reports.map((r) => (
            <li key={r.id}>
              <Link href={`/coach/clients/${id}/reports/${r.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-zinc-50">
                <span className="font-medium text-zinc-900">{monthName(r.period_start)} · {r.language === "sw" ? "Kiswahili" : "English"}</span>
                <StatusBadge tone={r.status === "final" ? "green" : "amber"}>{r.status === "final" ? "Final" : "Draft"}</StatusBadge>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-zinc-700">No reports yet.</p>
      )}
    </div>
  );
}
