import Link from "next/link";

export interface TodaySession {
  id: string;
  day_label: string | null;
  status: string;
  scheduled_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  set_logs?: { status: string }[] | null;
}

const time = (t: string) => new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });

/**
 * One calm line about today's training for a client: done (with sets), in progress, scheduled,
 * or a small Start link. After a finished workout, another one can still be added.
 */
export function TodayWorkout({ clientId, sessions, hideStart }: { clientId: string; sessions: TodaySession[]; hideStart?: boolean }) {
  const base = `/coach/clients/${clientId}/sessions`;
  const running = sessions.find((s) => s.started_at && !s.completed_at);
  const waiting = sessions.find((s) => !s.started_at && !s.completed_at);
  const finished = sessions.filter((s) => s.completed_at && s.status !== "skipped");

  return (
    <div className="flex flex-col divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white text-sm">
      {finished.map((s) => {
        const sets = s.set_logs ?? [];
        const done = sets.filter((x) => x.status === "completed" || x.status === "modified").length;
        return (
          <Link key={s.id} href={`${base}/${s.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-50">
            <span aria-hidden className="theme-fixed flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">✓</span>
            <span className="min-w-0 flex-1 truncate text-zinc-900">
              <span className="font-semibold">Workout done</span> · {s.day_label ?? "Session"}
              <span className="text-zinc-600">{sets.length ? ` · ${done}/${sets.length} sets` : ""} · {time(s.completed_at!)}</span>
            </span>
            <span className="shrink-0 text-xs text-orange-800">Insights</span>
          </Link>
        );
      })}
      {running ? (
        <Link href={`${base}/${running.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-50">
          <span aria-hidden className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-orange-600" />
          <span className="min-w-0 flex-1 truncate text-zinc-900"><span className="font-semibold">In progress</span> · {running.day_label ?? "Session"}</span>
          <span className="shrink-0 text-xs font-semibold text-orange-800">Open</span>
        </Link>
      ) : waiting ? (
        <Link href={`${base}/${waiting.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-50">
          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-orange-600" />
          <span className="min-w-0 flex-1 truncate text-zinc-900"><span className="font-semibold">Scheduled {time(waiting.scheduled_at!)}</span> · {waiting.day_label ?? "Session"}</span>
          <span className="shrink-0 text-xs font-semibold text-orange-800">Open</span>
        </Link>
      ) : hideStart ? null : (
        <Link href={base} className="flex items-center gap-3 px-4 py-2.5 hover:bg-zinc-50">
          <span aria-hidden className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-zinc-400 text-xs text-zinc-700">+</span>
          <span className="flex-1 font-semibold text-zinc-900">{finished.length ? "Add another workout today" : "Start today's workout"}</span>
        </Link>
      )}
    </div>
  );
}
