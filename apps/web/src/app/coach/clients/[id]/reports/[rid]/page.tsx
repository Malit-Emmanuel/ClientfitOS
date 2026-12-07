import Link from "next/link";
import { notFound } from "next/navigation";
import { checkDataSufficiency, projectRange } from "@clientfit/calculators";
import { createClient } from "@/lib/supabase/server";
import { fromLocal } from "@/lib/calendar";
import { periodChange } from "@/lib/report";
import { T, type Lang } from "@/lib/report-i18n";
import { GOAL_LABELS } from "@/lib/labels";
import { FuegoLogo } from "@/components/Brand";
import { LineChart } from "@/components/charts/LineChart";
import { fmt } from "@/components/charts/format";
import { ReportEditor } from "./ReportEditor";

const PROJECT_TYPES = new Set(["body_mass", "waist", "hip", "body_fat_pct", "e1rm_squat", "e1rm_bench", "e1rm_deadlift", "pushups_max", "run_5k"]);
const GOAL_SW: Record<string, string> = {
  fat_loss: "Kupunguza mafuta",
  body_composition: "Muundo wa mwili",
  muscle_gain: "Kuongeza misuli",
  strength: "Nguvu",
  wellness_mobility: "Ustawi na unyumbufu",
  endurance: "Ustahimilivu",
  sport_performance: "Utendaji wa michezo",
};

export default async function ReportPage({ params }: { params: Promise<{ id: string; rid: string }> }) {
  const { id, rid } = await params;
  const supabase = await createClient();
  const { data: report } = await supabase.from("client_reports").select("*").eq("id", rid).eq("client_id", id).maybeSingle();
  if (!report) notFound();
  const start = fromLocal(report.period_start, "00:00");
  const end = fromLocal(report.period_end, "00:00");
  const [{ data: client }, { data: goals }, { data: types }, { data: measures }, { data: sessions }, { data: appts }, { data: checkins }] = await Promise.all([
    supabase.from("clients").select("preferred_name, full_name").eq("id", id).maybeSingle(),
    supabase.from("goals").select("goal_type, description, target_value, unit, target_date, status, is_primary").eq("client_id", id).neq("status", "stopped").order("is_primary", { ascending: false }),
    supabase.from("measurement_types").select("code, name_en, name_sw, canonical_unit"),
    supabase.from("measurements").select("type_code, value, measured_at").eq("client_id", id).eq("is_current", true).lt("measured_at", end.toISOString()).order("measured_at"),
    supabase.from("sessions").select("status, duration_min").eq("client_id", id).gte("started_at", start.toISOString()).lt("started_at", end.toISOString()),
    supabase.from("appointments").select("id").eq("client_id", id).gte("starts_at", start.toISOString()).lt("starts_at", end.toISOString()).neq("status", "cancelled"),
    supabase.from("wellbeing_checkins").select("sleep_hours, energy, recovery").eq("client_id", id).gte("checked_at", start.toISOString()).lt("checked_at", end.toISOString()),
  ]);
  if (!client) notFound();
  const lang = report.language as Lang;
  const t = T[lang];
  const done = (sessions ?? []).filter((s) => s.status === "completed" || s.status === "modified");
  const minutes = done.reduce((a, s) => a + (s.duration_min ?? 0), 0);
  const typeMap = new Map((types ?? []).map((x) => [x.code, x]));
  const byType = new Map<string, { at: Date; value: number; iso: string }[]>();
  for (const m of measures ?? []) byType.set(m.type_code, [...(byType.get(m.type_code) ?? []), { at: new Date(m.measured_at), value: Number(m.value), iso: m.measured_at }]);
  const rows = [...byType.entries()]
    .map(([code, rs]) => ({ code, rs, change: periodChange(rs, start, end) }))
    .filter((r) => r.change.readingsInPeriod > 0);
  const avg = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x !== null).map(Number);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
  };
  const wb = { sleep: avg((checkins ?? []).map((c) => c.sleep_hours)), energy: avg((checkins ?? []).map((c) => c.energy)), recovery: avg((checkins ?? []).map((c) => c.recovery)) };
  const monthName = new Date(`${report.period_start}T12:00:00Z`).toLocaleDateString(lang === "sw" ? "sw-KE" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const signed = (v: number | null, unit: string) => (v === null ? "—" : `${v > 0 ? "+" : ""}${fmt(v, unit)}`);
  const name = (code: string) => (lang === "sw" ? typeMap.get(code)?.name_sw : null) ?? typeMap.get(code)?.name_en ?? code;
  const projections = report.include_projections
    ? rows
        .filter((r) => PROJECT_TYPES.has(r.code) && checkDataSufficiency(r.rs).sufficient)
        .map((r) => ({ r, p: projectRange(r.rs, 8) }))
        .filter((x) => x.p.status === "ok")
    : [];

  return (
    <div className="flex flex-col gap-5">
      <div className="print:hidden">
        <Link href={`/coach/clients/${id}/reports`} className="text-sm text-orange-800 underline">← Reports</Link>
        <ReportEditor report={{ id: report.id, clientId: id, status: report.status, language: lang, highlights: report.highlights ?? "", nextFocus: report.next_focus ?? "", includeProjections: report.include_projections }} />
      </div>

      <article className="mx-auto w-full max-w-[190mm] rounded-xl border border-zinc-200 bg-white p-6 text-zinc-900 print:border-0 print:p-0">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-4 border-orange-600 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-950">ClientFit <span className="text-orange-700">OS</span></p>
            <h1 className="mt-1 text-2xl font-bold">{t.title}</h1>
            <p className="mt-1 text-sm">{t.preparedFor}: <strong>{client.full_name ?? client.preferred_name}</strong></p>
            <p className="text-sm">{t.period}: {monthName} · {t.coach}: Emmanuel Malit</p>
          </div>
          <FuegoLogo width={130} />
        </header>

        {report.highlights ? (
          <section className="mt-5">
            <h2 className="text-lg font-semibold">{t.highlights}</h2>
            <p className="mt-1 whitespace-pre-line text-sm">{report.highlights}</p>
          </section>
        ) : null}

        <section className="mt-5">
          <h2 className="text-lg font-semibold">{t.goals}</h2>
          {goals?.length ? (
            <ul className="mt-1 text-sm">
              {goals.map((g, i) => (
                <li key={i} className="py-0.5">
                  <strong>{lang === "sw" ? GOAL_SW[g.goal_type] : GOAL_LABELS[g.goal_type]}</strong>
                  {g.description ? ` — ${g.description}` : ""}
                  {g.target_value !== null ? ` · ${t.target} ${g.target_value} ${g.unit ?? ""}` : ""}
                  {g.target_date ? ` ${t.by} ${new Date(g.target_date).toLocaleDateString("en-GB")}` : ""} · {t[`status_${g.status}`]}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm">{t.noGoals}</p>
          )}
        </section>

        <section className="mt-5">
          <h2 className="text-lg font-semibold">{t.training}</h2>
          <div className="mt-2 grid grid-cols-3 gap-3 text-center">
            {[[t.sessionsDone, String(done.length)], [t.sessionsBooked, String(appts?.length ?? 0)], [t.trainingTime, minutes ? `${minutes} ${t.minutes}` : "—"]].map(([k, v]) => (
              <div key={k} className="rounded-lg border border-zinc-200 p-3">
                <p className="text-2xl font-bold text-zinc-950">{v}</p>
                <p className="text-xs text-zinc-700">{k}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-5">
          <h2 className="text-lg font-semibold">{t.measures}</h2>
          {rows.length ? (
            <>
              <table className="mt-2 w-full text-left text-sm">
                <thead className="border-b border-zinc-300 text-zinc-700">
                  <tr><th className="py-1 font-medium">{t.measure}</th><th className="font-medium">{t.latest}</th><th className="font-medium">{t.thisMonth}</th><th className="font-medium">{t.sinceStart}</th></tr>
                </thead>
                <tbody>
                  {rows.map(({ code, change }) => {
                    const unit = typeMap.get(code)?.canonical_unit ?? "";
                    return (
                      <tr key={code} className="border-b border-zinc-100">
                        <td className="py-1.5">{name(code)}{code.startsWith("e1rm_") ? ` (${t.estimated})` : ""}</td>
                        <td>{change.end ? fmt(change.end.value, unit) : "—"}</td>
                        <td>{signed(change.changeInPeriod, unit)}</td>
                        <td>{signed(change.changeSinceFirst, unit)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 print:grid-cols-2">
                {rows.filter((r) => r.rs.length >= 2).slice(0, 4).map(({ code, rs }) => (
                  <LineChart key={code} title={name(code)} unit={typeMap.get(code)?.canonical_unit ?? ""} points={rs.map((x) => ({ at: x.iso, value: x.value }))} />
                ))}
              </div>
            </>
          ) : (
            <p className="text-sm">{t.noMeasures}</p>
          )}
        </section>

        {projections.length ? (
          <section className="mt-5 rounded-lg border border-orange-200 bg-orange-50 p-4">
            <h2 className="text-lg font-semibold">{t.projection}</h2>
            <ul className="mt-1 text-sm">
              {projections.map(({ r, p }) => {
                const unit = typeMap.get(r.code)?.canonical_unit ?? "";
                const low = Math.min(p.conservative!, p.optimistic!);
                const high = Math.max(p.conservative!, p.optimistic!);
                return <li key={r.code}>{t.projectionText.replace("{weeks}", "8").replace("{measure}", name(r.code).toLowerCase()).replace("{low}", fmt(low, unit)).replace("{high}", fmt(high, unit))}</li>;
              })}
            </ul>
            <p className="mt-2 text-xs text-zinc-700">{t.projectionNote}</p>
          </section>
        ) : null}

        <section className="mt-5">
          <h2 className="text-lg font-semibold">{t.wellbeing}</h2>
          {(checkins ?? []).length ? (
            <p className="mt-1 text-sm">
              {t.sleep}: {wb.sleep ?? "—"} {t.hours} · {t.energy}: {wb.energy ?? "—"} {t.outOf5} · {t.recovery}: {wb.recovery ?? "—"} {t.outOf5}
            </p>
          ) : (
            <p className="text-sm">{t.noCheckins}</p>
          )}
        </section>

        {report.next_focus ? (
          <section className="mt-5">
            <h2 className="text-lg font-semibold">{t.nextFocus}</h2>
            <p className="mt-1 whitespace-pre-line text-sm">{report.next_focus}</p>
          </section>
        ) : null}

        <footer className="mt-8 border-t border-zinc-200 pt-3 text-xs text-zinc-600">
          <p>{t.disclaimer}</p>
          <p className="mt-1">{t.confidential} · ClientFit OS · FUEGO Group of Companies</p>
        </footer>
      </article>
    </div>
  );
}
