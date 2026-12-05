import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function CoachHome() {
  const supabase = await createClient();
  const [{ count: clientCount }, { count: exerciseCount }] = await Promise.all([
    supabase.from("clients").select("id", { count: "exact", head: true }),
    supabase.from("exercises").select("id", { count: "exact", head: true }),
  ]);

  const cards = [
    { label: "Clients", value: clientCount ?? 0, note: "Add clients, record consent and PAR-Q+", href: "/coach/clients" },
    { label: "Exercises in your library", value: exerciseCount ?? 0, note: "Browse and filter", href: "/coach/exercises" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold text-zinc-900">Coach workspace</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => {
          const body = (
            <div className="rounded-xl border border-zinc-200 bg-white p-5">
              <p className="text-sm text-zinc-600">{c.label}</p>
              <p className="mt-1 text-3xl font-bold text-zinc-900">{c.value}</p>
              <p className="mt-2 text-sm text-zinc-600">{c.note}</p>
            </div>
          );
          return c.href ? (
            <Link key={c.label} href={c.href} className="hover:opacity-90">{body}</Link>
          ) : (
            <div key={c.label}>{body}</div>
          );
        })}
      </div>
    </div>
  );
}
