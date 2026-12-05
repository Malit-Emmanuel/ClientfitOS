import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

const CATEGORIES: Record<string, string> = {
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
  searchParams: Promise<{ category?: string; env?: string; lang?: string }>;
}) {
  const { category, env, lang } = await searchParams;
  const sw = lang === "sw";
  const supabase = await createClient();
  let query = supabase
    .from("exercises")
    .select("id, code, name_en, name_sw, category, equipment_note, environments, muscles, difficulty, cues_en, cues_sw")
    .order("code");
  if (category && category in CATEGORIES) query = query.eq("category", category);
  if (env && (ENVIRONMENTS as readonly string[]).includes(env)) query = query.contains("environments", [env]);
  const { data: exercises, error } = await query;

  const link = (next: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { category, env, lang, ...next };
    Object.entries(merged).forEach(([k, v]) => v && p.set(k, v));
    const s = p.toString();
    return `/coach/exercises${s ? `?${s}` : ""}`;
  };
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-emerald-700 bg-emerald-700 text-white" : "border-zinc-300 text-zinc-800 hover:border-emerald-700"}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-2xl font-bold text-zinc-900">Exercise library</h1>
        <div className="flex flex-wrap gap-2">
          <Link href="/coach/exercises/new" className="rounded-full bg-emerald-700 px-3 py-1 text-sm font-semibold text-white">+ Add exercise</Link>
          <Link href={link({ lang: undefined })} className={chip(!sw)}>English</Link>
          <Link href={link({ lang: "sw" })} className={chip(sw)}>Kiswahili</Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Filter by category">
        <Link href={link({ category: undefined })} className={chip(!category)}>All</Link>
        {Object.entries(CATEGORIES).map(([key, label]) => (
          <Link key={key} href={link({ category: key })} className={chip(category === key)}>{label}</Link>
        ))}
      </div>
      <div className="flex flex-wrap gap-2" aria-label="Filter by where the client trains">
        <Link href={link({ env: undefined })} className={chip(!env)}>Anywhere</Link>
        {ENVIRONMENTS.map((e) => (
          <Link key={e} href={link({ env: e })} className={chip(env === e)}>{e[0].toUpperCase() + e.slice(1)}</Link>
        ))}
      </div>

      {error ? <p className="text-sm text-red-800">Could not load exercises.</p> : null}
      <p className="text-sm text-zinc-600">{exercises?.length ?? 0} exercises</p>

      <ul className="grid gap-3 md:grid-cols-2">
        {exercises?.map((x) => (
          <li key={x.id} className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-zinc-600">{x.code}</p>
                <h2 className="text-base font-semibold text-zinc-900">{sw ? x.name_sw ?? x.name_en : x.name_en}</h2>
                <p className="text-sm text-zinc-600">{sw ? x.name_en : x.name_sw}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span className="whitespace-nowrap rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-800">
                  {LEVELS[x.difficulty ?? 1]}
                </span>
                <Link href={`/coach/exercises/${x.id}/edit`} className="text-xs text-emerald-800 underline">Edit</Link>
              </div>
            </div>
            <p className="mt-2 text-sm text-zinc-800">{sw ? x.cues_sw ?? x.cues_en : x.cues_en}</p>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-zinc-600">
              <dt className="font-medium">Category</dt><dd>{CATEGORIES[x.category] ?? x.category}</dd>
              <dt className="font-medium">Muscles</dt><dd>{(x.muscles ?? []).join(", ")}</dd>
              <dt className="font-medium">Equipment</dt><dd>{x.equipment_note}</dd>
              <dt className="font-medium">Where</dt><dd>{(x.environments ?? []).join(", ")}</dd>
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
