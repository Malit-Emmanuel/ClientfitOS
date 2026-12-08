import Link from "next/link";
import { redirect } from "next/navigation";
import { requireCoach } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ACTION_TEXT, TABLE_TEXT } from "@/lib/privacy";

const PAGE = 100;

/**
 * Who changed what, and when. The log never stores record content, only the
 * kind of record, the action and who did it.
 */
export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ client?: string; page?: string }> }) {
  const coach = await requireCoach();
  if (coach.role !== "owner") redirect("/coach");
  const { client, page } = await searchParams;
  const pageNo = Math.max(0, Number.parseInt(page ?? "0", 10) || 0);
  const supabase = await createClient();

  let query = supabase
    .from("audit_events")
    .select("id, occurred_at, actor_id, action, table_name, record_id, client_id")
    .order("occurred_at", { ascending: false })
    .range(pageNo * PAGE, pageNo * PAGE + PAGE - 1);
  if (client) query = query.eq("client_id", client);
  const [{ data: events, error }, { data: clients }] = await Promise.all([query, supabase.from("clients").select("id, preferred_name").order("preferred_name")]);
  const nameOf = new Map((clients ?? []).map((c) => [c.id, c.preferred_name as string]));

  const link = (next: { client?: string; page?: number }) => {
    const p = new URLSearchParams();
    const c = "client" in next ? next.client : client;
    if (c) p.set("client", c);
    if (next.page) p.set("page", String(next.page));
    const s = p.toString();
    return `/coach/settings/activity${s ? `?${s}` : ""}`;
  };
  const when = (s: string) => new Date(s).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Nairobi" });
  const who = (actor: string | null) => (!actor ? "System" : actor === coach.userId ? "You" : "Another account");
  const chip = (active: boolean) =>
    `flex h-9 shrink-0 items-center rounded-full border px-3.5 text-sm font-semibold ${active ? "theme-fixed border-zinc-950 bg-zinc-950 text-white" : "border-zinc-300 text-zinc-800 hover:border-zinc-950"}`;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Activity log</h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-700">
          Who added, changed or deleted client records, and when. It never stores what was written, only that a change happened.
        </p>
      </div>

      <nav aria-label="Filter by client" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Link href={link({ client: undefined })} className={chip(!client)}>All clients</Link>
        {(clients ?? []).map((c) => (
          <Link key={c.id} href={link({ client: c.id })} className={chip(client === c.id)}>{c.preferred_name}</Link>
        ))}
      </nav>

      {error ? <p className="text-sm text-red-800">Could not load the activity log.</p> : null}
      {events?.length ? (
        <ol className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          {events.map((e) => (
            <li key={e.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
              <span className="text-zinc-900">
                <span className="font-semibold">{who(e.actor_id)}</span> · {(ACTION_TEXT[e.action] ?? e.action).toLowerCase()}{" "}
                {TABLE_TEXT[e.table_name] ?? e.table_name.replaceAll("_", " ")}
                {e.client_id ? (
                  <>
                    {" "}for{" "}
                    <Link href={`/coach/clients/${e.client_id}`} className="font-semibold text-orange-800 underline">{nameOf.get(e.client_id) ?? "a removed client"}</Link>
                  </>
                ) : null}
              </span>
              <time dateTime={e.occurred_at} className="text-xs text-zinc-600">{when(e.occurred_at)}</time>
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-2xl border border-dashed border-zinc-300 p-5 text-sm text-zinc-700">No activity yet.</p>
      )}

      <div className="flex justify-between text-sm">
        {pageNo > 0 ? <Link href={link({ page: pageNo - 1 })} className="font-semibold text-orange-800 underline">← Newer</Link> : <span />}
        {events?.length === PAGE ? <Link href={link({ page: pageNo + 1 })} className="font-semibold text-orange-800 underline">Older →</Link> : null}
      </div>
    </div>
  );
}
