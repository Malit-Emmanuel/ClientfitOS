import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ExerciseForm } from "../ExerciseForm";

export default async function NewExercisePage() {
  const supabase = await createClient();
  const { data: all } = await supabase.from("exercises").select("id, code, name_en").order("code");
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <Link href="/coach/exercises" className="text-sm text-orange-800 underline">← Exercise library</Link>
      <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Add an exercise</h1>
      <ExerciseForm values={{}} others={(all ?? []).map((e) => ({ id: e.id, label: `${e.code ?? ""} ${e.name_en}`.trim() }))} />
    </div>
  );
}
