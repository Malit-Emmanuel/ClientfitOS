import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { card, darkButton, secondaryButton, sectionTitle } from "@/components/ui";
import { FeedbackForm } from "./FeedbackForm";
import { setStatus } from "./actions";
import { daysAgoIso, groupEvents } from "./group";

const KIND_TEXT: Record<string, string> = { error: "Error", slow: "Slow", feedback: "Feedback" };

/**
 * App health: what has gone wrong recently. The scheduled improvement agent reads the
 * same rows and opens pull requests with fixes; the owner merges or closes them.
 */
export default async function AppHealthPage() {
  const coach = await requireCoach();
  const isOwner = coach.role === "owner";
  const since = daysAgoIso(30);
  const { data, error } = isOwner
    ? await (await createClient())
        .from("app_events")
        .select("occurred_at, source, kind, route, message, fingerprint, status")
        .gte("occurred_at", since)
        .order("occurred_at", { ascending: false })
        .limit(1000)
    : { data: null, error: null };
  const groups = groupEvents(data ?? []);
  const open = groups.filter((g) => g.status === "new" || g.status === "triaged");
  const when = (s: string) => new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="display text-4xl text-zinc-950 lg:text-5xl">App health</h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-700">
          Errors, slow requests and feedback from the last 30 days. They feed the improvement agent, which proposes fixes for you to review. It never stores client records.
        </p>
      </div>

      <section className={card}>
        <h2 className={`${sectionTitle} mb-3`}>Report a problem</h2>
        <FeedbackForm />
      </section>

      {isOwner ? (
        <section className="flex flex-col gap-3">
          <h2 className={sectionTitle}>Open problems ({open.length})</h2>
          {error ? <p className="text-sm text-red-800">Could not load app events.</p> : null}
          {open.length ? (
            <ol className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
              {open.map((g) => (
                <li key={g.fingerprint} className="flex flex-col gap-2 px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-zinc-950">
                      {KIND_TEXT[g.kind] ?? g.kind} · {g.source} · {g.route ?? "no page"}
                    </span>
                    <span className="text-xs text-zinc-600">
                      {g.count}× · last {when(g.lastSeen)} · {g.status}
                    </span>
                  </div>
                  <p className="break-words text-zinc-800">{g.message}</p>
                  <form action={setStatus} className="flex flex-wrap gap-2">
                    <input type="hidden" name="fingerprint" value={g.fingerprint} />
                    {g.status === "new" ? <button name="status" value="triaged" className={secondaryButton}>Seen</button> : null}
                    <button name="status" value="fixed" className={darkButton}>Fixed</button>
                    <button name="status" value="ignored" className={secondaryButton}>Ignore</button>
                  </form>
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-2xl border border-dashed border-zinc-300 p-5 text-sm text-zinc-700">Nothing open. The app is running cleanly.</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
