import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { updateRequest } from "@/app/coach/clients/privacy-actions";
import { StatusBadge } from "@/components/StatusBadge";
import { card, field, primaryButton, secondaryButton } from "@/components/ui";
import { toLocal } from "@/lib/calendar";
import { daysLeft, isOpen, isRequestKind, KIND_TEXT, REQUEST_STATUSES, STATUS_TEXT, type RequestStatus } from "@/lib/privacy";
import { RequestForm } from "./RequestForm";

export default async function PrivacyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: client }, { data: requests }] = await Promise.all([
    supabase.from("clients").select("id, preferred_name").eq("id", id).maybeSingle(),
    supabase.from("data_requests").select("id, kind, details, status, received_at, due_on, resolved_at, resolution").eq("client_id", id).order("received_at", { ascending: false }),
  ]);
  if (!client) notFound();
  const today = toLocal(new Date()).date;
  const date = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Nairobi" }) : "—");

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/coach/clients/${id}`} className="text-sm font-semibold text-orange-800 underline">← {client.preferred_name}</Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="display text-4xl text-zinc-950 lg:text-5xl">Privacy</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-700">
            Requests from {client.preferred_name} about their data. Deadlines follow Kenya&apos;s Data Protection (General) Regulations, 2021.
          </p>
        </div>
        <a href={`/coach/clients/${id}/export`} className={secondaryButton} download>Download full record</a>
      </div>

      <section className={card}>
        <h2 className="display text-xl text-zinc-950 lg:text-2xl">Log a request</h2>
        <RequestForm clientId={id} today={today} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="display text-xl text-zinc-950 lg:text-2xl">Requests</h2>
        {requests?.length ? (
          requests.map((r) => {
            const kind = isRequestKind(r.kind) ? KIND_TEXT[r.kind] : { label: r.kind, hint: "", regulation: "" };
            const open = isOpen(r.status);
            const left = r.due_on ? daysLeft(r.due_on, today) : null;
            return (
              <article key={r.id} className={card}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-zinc-950">{kind.label}</p>
                    <p className="text-sm text-zinc-600">Received {date(r.received_at)} · due {r.due_on ? date(r.due_on) : "—"} · {kind.regulation}</p>
                  </div>
                  {open && left !== null ? (
                    <StatusBadge tone={left < 0 ? "red" : left <= 3 ? "amber" : "grey"}>
                      {left < 0 ? `Overdue by ${-left} day${left === -1 ? "" : "s"}` : left === 0 ? "Due today" : `${left} day${left === 1 ? "" : "s"} left`}
                    </StatusBadge>
                  ) : (
                    <StatusBadge tone={r.status === "completed" ? "green" : "grey"}>{STATUS_TEXT[r.status as RequestStatus] ?? r.status} {date(r.resolved_at)}</StatusBadge>
                  )}
                </div>
                {r.details ? <p className="mt-2 text-sm text-zinc-800">{r.details}</p> : null}
                {open ? (
                  <>
                    {kind.hint ? <p className="mt-2 rounded-xl bg-zinc-100 px-3 py-2 text-sm text-zinc-800">{kind.hint}</p> : null}
                    <form action={updateRequest} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start">
                      <input type="hidden" name="request_id" value={r.id} />
                      <input type="hidden" name="client_id" value={id} />
                      <select name="status" defaultValue={r.status} aria-label="Status" className={`${field} sm:w-44`}>
                        {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{STATUS_TEXT[s]}</option>)}
                      </select>
                      <input name="resolution" defaultValue={r.resolution ?? ""} maxLength={1000} placeholder="What you did, or the reasons for refusing" className={`${field} flex-1`} />
                      <button type="submit" className={primaryButton}>Save</button>
                    </form>
                  </>
                ) : r.resolution ? (
                  <p className="mt-2 text-sm text-zinc-800"><span className="font-semibold">Outcome:</span> {r.resolution}</p>
                ) : null}
              </article>
            );
          })
        ) : (
          <p className="rounded-2xl border border-dashed border-zinc-300 p-5 text-sm text-zinc-700">No requests yet.</p>
        )}
      </section>

      <p className="text-xs text-zinc-600">
        Refusing a correction or an export must be explained to the client in writing within 7 days. Access, deletion and objection requests are free of charge.
        Check these rules with your lawyer before real client data is entered.
      </p>
    </div>
  );
}
