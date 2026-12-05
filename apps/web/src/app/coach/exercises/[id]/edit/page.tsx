import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ExerciseForm } from "../../ExerciseForm";

export default async function EditExercisePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: ex }, { data: all }] = await Promise.all([
    supabase.from("exercises").select("*").eq("id", id).maybeSingle(),
    supabase.from("exercises").select("id, code, name_en").neq("id", id).order("code"),
  ]);
  if (!ex) notFound();
  return (
    <div className="flex max-w-3xl flex-col gap-5">
      <Link href="/coach/exercises" className="text-sm text-emerald-800 underline">← Exercise library</Link>
      <h1 className="text-2xl font-bold text-zinc-900">Edit {ex.name_en}</h1>
      <ExerciseForm values={ex} others={(all ?? []).map((e) => ({ id: e.id, label: `${e.code ?? ""} ${e.name_en}`.trim() }))} />
    </div>
  );
}
