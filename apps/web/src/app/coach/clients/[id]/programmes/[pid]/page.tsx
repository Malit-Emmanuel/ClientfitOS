import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getReadiness } from "@/lib/clients";
import { matchExercise } from "@/lib/matching";
import { StatusBadge } from "@/components/StatusBadge";
import { card, secondaryButton } from "@/components/ui";
import { archiveProgramme, createNewVersion, removeProgrammeItem } from "@/app/coach/clients/programme-actions";
import { AddItemForm, type ExerciseOption } from "./AddItemForm";
import { ProgrammeDayBuilder } from "./ProgrammeDayBuilder";
import { ActivateButton } from "./ActivateButton";
import { PHASES, byPhaseThenPosition, groupByPhase, isPhase } from "@/lib/phases";

const fmtRest = (s: number | null) => (s === null ? null : s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")} rest` : `${s}s rest`);

export default async function ProgrammePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; pid: string }>;
  searchParams: Promise<{ day?: string; all?: string; phase?: string }>;
}) {
  const { id, pid } = await params;
  const { day, all, phase } = await searchParams;
  const supabase = await createClient();
  const [{ data: client }, { data: p }, { data: items }, { data: exercises }, { data: envRows }, readiness, { data: screening }] = await Promise.all([
    supabase.from("clients").select("preferred_name").eq("id", id).maybeSingle(),
    supabase.from("programmes").select("*").eq("id", pid).eq("client_id", id).maybeSingle(),
    supabase.from("programme_items").select("*").eq("programme_id", pid).order("day_label").order("position"),
    supabase.from("exercises").select("id, code, name_en, name_sw, category, body_part, muscles, target, environments, equipment, equipment_any, is_published, safety_notes").order("code"),
    supabase.from("client_equipment").select("environment, equipment").eq("client_id", id),
    getReadiness(id),
    supabase.from("screenings").select("restrictions").eq("client_id", id).order("screened_at", { ascending: false }).limit(1),
  ]);
  if (!client || !p) notFound();

  const exMap = new Map((exercises ?? []).map((e) => [e.id, e]));
  const equipmentFor = new Map((envRows ?? []).map((r) => [r.environment as string, r.equipment as string[]]));
  const env = p.environment as string | null;
  const options: ExerciseOption[] = (exercises ?? [])
    .filter((e) => e.is_published)
    .map((e) => {
      const m = env
        ? matchExercise({ environments: e.environments ?? [], equipment: e.equipment ?? [], equipmentAny: e.equipment_any ?? [] }, env, equipmentFor.get(env) ?? [])
        : { fits: true, missing: [] };
      return {
        id: e.id,
        label: `${e.code ?? ""} ${e.name_en}`.trim(),
        group: e.body_part ?? null,
        search: [e.name_sw, e.target, ...(e.muscles ?? []), ...(e.equipment ?? [])].filter(Boolean).join(" "),
        fits: m.fits,
        missing: m.missing,
      };
    })
    .filter((o) => all === "1" || o.fits);

  const days = [...new Set((items ?? []).map((i) => i.day_label))];
  const restrictions = screening?.[0]?.restrictions;
  const isDraft = p.status === "draft";
  const tone = p.status === "active" ? "green" : p.status === "draft" ? "amber" : "grey";

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/coach/clients/${id}/programmes`} className="text-sm text-orange-800 underline">← {client.preferred_name}&apos;s programmes</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="display text-4xl text-zinc-950 lg:text-5xl">{p.title}</h1>
          <p className="text-sm text-zinc-700">
            Version {p.version} · {env ?? "mixed environment"}
            {p.starts_on ? ` · from ${p.starts_on}` : ""}{p.ends_on ? ` · review by ${p.ends_on}` : ""}
            {p.approved_at ? ` · approved ${new Date(p.approved_at).toLocaleDateString("en-GB")}` : ""}
          </p>
        </div>
        <StatusBadge tone={tone}>{p.status}</StatusBadge>
      </div>

      {restrictions ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Restrictions from screening</p>
          <p>{restrictions}</p>
        </div>
      ) : null}
      {p.rationale ? <p className="text-sm text-zinc-800">{p.rationale}</p> : null}

      {days.length === 0 ? <p className="text-sm text-zinc-700">No exercises yet.</p> : null}
      {days.map((d) => (
        <section key={d} className={card}>
          <h2 className="display text-xl text-zinc-950 lg:text-2xl">{d}</h2>
          {groupByPhase((items ?? []).filter((i) => i.day_label === d).sort(byPhaseThenPosition)).map((g) => (
            <div key={g.phase} className="mt-3">
              <h3 className="flex items-baseline gap-2 border-b border-zinc-200 pb-1 text-xs font-bold uppercase tracking-wide text-orange-700">
                {PHASES[g.phase].en}
                <span className="font-semibold normal-case tracking-normal text-zinc-600">{g.items.length} exercise{g.items.length === 1 ? "" : "s"}</span>
              </h3>
              <ol className="divide-y divide-zinc-100">
                {g.items.map((i) => {
                  const ex = exMap.get(i.exercise_id);
                  const dose = [
                    i.sets ? `${i.sets} sets` : null,
                    i.reps ? `${i.reps} reps` : null,
                    i.duration_s ? `${Math.round(i.duration_s / 6) / 10} min` : null,
                    i.distance_m ? `${i.distance_m} m` : null,
                    i.load_kg !== null ? `${i.load_kg} kg` : null,
                    i.tempo ? `tempo ${i.tempo}` : null,
                    fmtRest(i.rest_s),
                    i.rpe_target ? `RPE ${i.rpe_target}` : null,
                    i.rir_target !== null ? `RIR ${i.rir_target}` : null,
                  ].filter(Boolean).join(" · ");
                  return (
                    <li key={i.id} className="flex flex-wrap items-start justify-between gap-3 py-2 text-sm">
                      <div>
                        <p className="font-medium text-zinc-900">{i.superset ? <span className="theme-fixed mr-1.5 rounded bg-orange-600 px-1.5 text-xs font-bold text-zinc-950" title="Superset: done back to back with the other exercises marked with this letter">{i.superset}</span> : null}{ex?.name_en ?? "Exercise"} <span className="text-zinc-600">{ex?.name_sw ? `· ${ex.name_sw}` : ""}</span></p>
                        <p className="text-zinc-800">{dose}</p>
                        {i.notes ? <p className="text-zinc-700">{i.notes}</p> : null}
                        {ex?.safety_notes ? <p className="text-xs text-amber-900">Safety: {ex.safety_notes}</p> : null}
                      </div>
                      {isDraft ? (
                        <form action={removeProgrammeItem}>
                          <input type="hidden" name="item_id" value={i.id} />
                          <input type="hidden" name="programme_id" value={p.id} />
                          <button type="submit" className="text-sm text-red-800 underline">Remove</button>
                        </form>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </section>
      ))}

      {isDraft ? (
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="display text-xl text-zinc-950 lg:text-2xl">Build a day</h2>
            {env ? (
              <Link href={`?${new URLSearchParams({ ...(day ? { day } : {}), ...(all === "1" ? {} : { all: "1" }) })}`} className="text-sm text-orange-800 underline">
                {all === "1" ? "Show only exercises that fit" : "Show all exercises"}
              </Link>
            ) : null}
          </div>
          {env ? (
            <p className="mt-1 text-sm text-zinc-700">
              {all === "1" ? "Showing all exercises; ones that don't fit say what is missing." : `Showing exercises that fit ${client.preferred_name}'s ${env} equipment.`}
              {!equipmentFor.has(env) ? " No equipment recorded for this place yet — only bodyweight exercises will fit." : ""}
            </p>
          ) : null}
          <ProgrammeDayBuilder programmeId={p.id} options={options} defaultDay={day ?? (days.length ? "" : "Day A")} />
          <details className="mt-5 border-t border-zinc-200 pt-3">
            <summary className="cursor-pointer text-sm font-semibold text-orange-800">Add to an existing day instead (one part at a time)</summary>
            <AddItemForm programmeId={p.id} options={options} defaultDay={day ?? days[days.length - 1] ?? "Day A"} defaultPhase={isPhase(phase) ? phase : "main"} />
          </details>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-3">
        {isDraft ? <ActivateButton programmeId={p.id} ready={readiness.readyToTrain} /> : null}
        {p.status !== "draft" ? (
          <form action={createNewVersion}>
            <input type="hidden" name="programme_id" value={p.id} />
            <button type="submit" className={secondaryButton}>Create new version</button>
          </form>
        ) : null}
        {p.status === "active" ? (
          <form action={archiveProgramme}>
            <input type="hidden" name="programme_id" value={p.id} />
            <button type="submit" className={secondaryButton}>End programme</button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
