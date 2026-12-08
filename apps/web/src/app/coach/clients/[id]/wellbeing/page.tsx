import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { averages, coachingPrompts, withinDays, type CheckIn } from "@/lib/wellbeing";
import { card } from "@/components/ui";
import { CheckInForm } from "./CheckInForm";

const SCALES: [keyof CheckIn, string, boolean][] = [
  ["sleepQuality", "Sleep quality", true],
  ["energy", "Energy", true],
  ["stress", "Stress", false],
  ["soreness", "Soreness", false],
  ["mood", "Mood", true],
  ["recovery", "Recovery", true],
];

export default async function WellbeingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: rows }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("wellbeing_checkins").select("*").eq("client_id", id).order("checked_at", { ascending: false }).limit(60),
  ]);
  if (!client) notFound();
  const checkIns: CheckIn[] = (rows ?? []).map((r) => ({
    checkedAt: new Date(r.checked_at),
    sleepHours: r.sleep_hours === null ? null : Number(r.sleep_hours),
    sleepQuality: r.sleep_quality,
    energy: r.energy,
    stress: r.stress,
    soreness: r.soreness,
    mood: r.mood,
    recovery: r.recovery,
  }));
  const last7 = averages(withinDays(checkIns, 7));
  const prompts = coachingPrompts(checkIns);
  const date = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm text-orange-800 underline">← {client.preferred_name}</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Wellbeing check-ins</h1>
      <p className="text-sm text-zinc-700">Self-reported and optional. These are signals for a conversation, not a diagnosis.</p>

      {prompts.map((p) => (
        <p key={p.key} className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950">{p.text}</p>
      ))}

      <section className={`${card} grid grid-cols-2 gap-3 text-sm sm:grid-cols-4`}>
        <p className="col-span-2 font-semibold text-zinc-900 sm:col-span-4">Last 7 days (average)</p>
        <div><p className="text-zinc-600">Sleep</p><p className="text-lg font-bold">{last7.sleepHours ?? "—"} h</p></div>
        {SCALES.map(([k, l]) => (
          <div key={k}><p className="text-zinc-600">{l}</p><p className="text-lg font-bold">{(last7 as Record<string, number | null>)[k] ?? "—"}<span className="text-sm font-normal text-zinc-600"> /5</span></p></div>
        ))}
      </section>

      <section className={card}>
        <h2 className="display text-xl text-zinc-950 lg:text-2xl">Record a check-in</h2>
        <CheckInForm clientId={id} />
      </section>

      {checkIns.length ? (
        <section className={`${card} overflow-x-auto`}>
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-zinc-600">
              <tr><th className="py-1 pr-3 font-medium">Date</th><th className="pr-3 font-medium">Sleep</th>{SCALES.map(([k, l]) => <th key={k} className="pr-3 font-medium">{l}</th>)}</tr>
            </thead>
            <tbody>
              {checkIns.map((c, i) => (
                <tr key={i} className="border-t border-zinc-100">
                  <td className="py-1.5 pr-3">{date(c.checkedAt)}</td>
                  <td className="pr-3">{c.sleepHours ?? "—"}{c.sleepHours !== null ? " h" : ""}</td>
                  {SCALES.map(([k]) => <td key={k} className="pr-3">{(c[k] as number | null) ?? "—"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-zinc-600">Scales: 1–5. For stress and soreness, higher means more; for the others, higher is better.</p>
        </section>
      ) : null}
    </div>
  );
}
