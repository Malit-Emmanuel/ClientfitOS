"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/** Type-to-search for the exercise library: updates ?q= as you type, keeping the other filters. */
export function ExerciseSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  useEffect(() => {
    const current = params.get("q") ?? "";
    if (q.trim() === current) return;
    const t = setTimeout(() => {
      const next = new URLSearchParams(params.toString());
      if (q.trim()) next.set("q", q.trim());
      else next.delete("q");
      const s = next.toString();
      router.replace(`${pathname}${s ? `?${s}` : ""}`, { scroll: false });
    }, 250);
    return () => clearTimeout(t);
  }, [q, params, pathname, router]);

  return (
    <div className="max-w-xl">
      <label htmlFor="exercise-search" className="sr-only">Search exercises</label>
      <input
        id="exercise-search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search exercises, e.g. squat, bench, glutes"
        autoComplete="off"
        className="w-full rounded-full border border-zinc-300 bg-white px-4 py-2.5 text-base text-zinc-900 placeholder:text-zinc-500"
      />
    </div>
  );
}
