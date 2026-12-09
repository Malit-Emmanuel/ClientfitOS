import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { BODY_PARTS, filterExercises, groupByBodyPart, isBodyPart } from "@/lib/exercise-groups";
import { ExerciseSearch } from "./ExerciseSearch";
import { BodyMap } from "@/components/BodyMap";
import { setPublished } from "./actions";

const CATEGORIES: Record<string, string> = {
  warm_up: "Warm-up",
  lower_body: "Lower Body",
  upper_push: "Upper Push",
  upper_pull: "Upper Pull",
  core: "Core",
  power: "Power",
  cardio: "Cardio",
  carry: "Carry",
  mobility: "Mobility",
};
const LEVELS: Record<number, string> = { 1: "Beginner", 2: "Intermediate", 3: "Advanced" };
const ENVIRONMENTS = ["gym", "home", "outdoor"] as const;

export default async function ExercisesPage({
  searchParams,
}: {
  searchParams: Promise<{ part?: string; env?: string; lang?: string; q?: string }>;
}) {
  const { part, env, lang, q } = await searchParams;
  const sw = lang === "sw";
  const supabase = await createClient();
  let query = supabase
    .from("exercises")
    .select("id, code, name_en, name_sw, category, body_part, target, equipment_note, environments, muscles, difficulty, cues_en, cues_sw, is_published")
    .order("code");
  if (isBodyPart(part)) query = query.eq("body_part", part);
  if (env && (ENVIRONMENTS as readonly string[]).includes(env)) query = query.contains("environments", [env]);
  const { data: found, error } = await query;
  // Type-to-search: every word must appear in the code, names, target or muscles.
  const exercises = found
    ? filterExercises(
        found.map((x) => ({ ...x, label: `${x.code ?? ""} ${x.name_en}`, group: x.body_part, search: [x.name_sw, x.target, ...(x.muscles ?? [])].filter(Boolean).join(" ") })),
        q ?? "",
        "all",
      )
    : null;

  const link = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { part, env, lang, q, ...next };
    Object.entries(merged).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return `/coach/exercises${s ? `?${s}` : ""}`;
  };
  const chip = (active: boolean) =>
    `flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm font-semibold ${active ? "theme-fixed border-zinc-950 bg-zinc-950 text-white outline-2 outline-orange-600" : "border-zinc-300 text-zinc-800 hover:border-zinc-950"}`;
  const heading = isBodyPart(part) ? (sw ? BODY_PARTS[part].sw : BODY_PARTS[part].en) : sw ? "Mazoezi" : "Library";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-600">
            Exercise library · {exercises?.length ?? 0} exercises
          </p>
          <h1 className="display mt-1 text-[clamp(2.75rem,6vw,4.5rem)] [--split:42%]"><span className="split-text inline-block">{heading}</span></h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/coach/exercises/new" className="theme-fixed flex h-10 items-center rounded-full bg-orange-600 px-4 text-sm font-bold text-zinc-950 hover:bg-orange-500">+ Add exercise</Link>
          <Link href={link({ lang: undefined })} className={chip(!sw)}>English</Link>
          <Link href={link({ lang: "sw" })} className={chip(sw)}>Kiswahili</Link>
        </div>
      </div>

      <Suspense fallback={null}>
        <ExerciseSearch />
      </Suspense>

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="Filter by body part">
        <Link href={link({ part: undefined })} className={chip(!part)}>All</Link>
        {Object.entries(BODY_PARTS).map(([key, label]) => (
          <Link key={key} href={link({ part: key })} className={chip(part === key)}>{sw ? label.sw : label.en}</Link>
        ))}
      </nav>
      <div className="flex flex-wrap gap-2" aria-label="Filter by where the client trains">
        <Link href={link({ env: undefined })} className={chip(!env)}>Anywhere</Link>
        {ENVIRONMENTS.map((e) => (
          <Link key={e} href={link({ env: e })} className={chip(env === e)}>{e[0].toUpperCase() + e.slice(1)}</Link>
        ))}
      </div>

      {error ? <p className="text-sm text-red-800">Could not load exercises.</p> : null}
      <p className="text-sm text-zinc-600">
        {exercises?.length ?? 0} exercises · {exercises?.filter((x) => !x.is_published).length ?? 0} drafts. Drafts can&apos;t be added to programmes until you publish them.
      </p>

      {q && exercises?.length === 0 ? (
        <p className="rounded-2xl bg-zinc-100 p-4 text-sm text-zinc-800">No exercise matches &ldquo;{q}&rdquo;{isBodyPart(part) ? " in this body part" : ""}. Try fewer letters, or tap All.</p>
      ) : null}
      {groupByBodyPart(exercises ?? []).map((group) => (
      <section key={group.key} className="flex flex-col gap-3">
      <h2 className="display flex items-end gap-3 border-b-2 border-zinc-950 pb-1 text-xl text-zinc-950 lg:text-2xl">
        {group.key === "none" ? null : <BodyMap parts={[group.key]} className="h-16 w-auto shrink-0" />}
        {group.key === "none" ? "Not grouped yet" : sw ? BODY_PARTS[group.key].sw : BODY_PARTS[group.key].en}
        <span className="ml-2 font-sans text-sm font-semibold text-orange-700">{group.items.length}</span>
      </h2>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {group.items.map((x) => (
          <li key={x.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-zinc-600">{x.code}</p>
                <h3 className="text-base font-bold text-zinc-950">{sw ? x.name_sw ?? x.name_en : x.name_en}</h3>
                <p className="text-sm text-zinc-600">{sw ? x.name_en : x.name_sw}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="whitespace-nowrap rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-800">
                  {LEVELS[x.difficulty ?? 1]}
                </span>
                {x.is_published ? null : (
                  <form action={setPublished} className="flex items-center gap-1">
                    <input type="hidden" name="id" value={x.id} />
                    <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold uppercase text-orange-900">Draft</span>
                    <button name="publish" value="1" className="text-xs font-semibold text-orange-800 underline">Publish</button>
                  </form>
                )}
                <Link href={`/coach/exercises/${x.id}/edit`} className="text-xs text-orange-800 underline">Edit</Link>
              </div>
            </div>
            <p className="mt-2 text-sm text-zinc-800">{sw ? x.cues_sw ?? x.cues_en : x.cues_en}</p>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-zinc-600">
              <dt className="font-medium">Target</dt><dd>{x.target ?? "—"}</dd>
              <dt className="font-medium">Type</dt><dd>{CATEGORIES[x.category] ?? x.category}</dd>
              <dt className="font-medium">Muscles</dt><dd>{(x.muscles ?? []).join(", ")}</dd>
              <dt className="font-medium">Equipment</dt><dd>{x.equipment_note}</dd>
              <dt className="font-medium">Where</dt><dd>{(x.environments ?? []).join(", ")}</dd>
            </dl>
          </li>
        ))}
      </ul>
      </section>
      ))}
    </div>
  );
}
