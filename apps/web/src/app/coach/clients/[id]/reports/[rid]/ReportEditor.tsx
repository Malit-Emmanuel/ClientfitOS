"use client";
import { useActionState } from "react";
import { deleteReportDraft, saveReport } from "@/app/coach/clients/report-actions";
import { StatusBadge } from "@/components/StatusBadge";
import { field, label, primaryButton, secondaryButton } from "@/components/ui";

interface R { id: string; clientId: string; status: string; language: string; highlights: string; nextFocus: string; includeProjections: boolean }

export function ReportEditor({ report }: { report: R }) {
  const [state, action, pending] = useActionState(saveReport, undefined);
  const final = report.status === "final";
  return (
    <div className="mt-3 flex flex-col gap-4 rounded-xl border border-zinc-200 bg-zinc-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-zinc-900">Monthly report</h1>
        <div className="flex items-center gap-2">
          <StatusBadge tone={final ? "green" : "amber"}>{final ? "Final" : "Draft"}</StatusBadge>
          <button type="button" onClick={() => window.print()} className={primaryButton}>Print / save as PDF</button>
        </div>
      </div>
      {final ? (
        <p className="text-sm text-zinc-700">This report is final and can be printed or saved as PDF and shared with the client.</p>
      ) : (
        <form action={action} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={report.id} />
          <div className="max-w-xs">
            <label htmlFor="language" className={label}>Language</label>
            <select id="language" name="language" defaultValue={report.language} className={field}>
              <option value="en">English</option>
              <option value="sw">Kiswahili</option>
            </select>
          </div>
          <div>
            <label htmlFor="highlights" className={label}>This month — your words to the client</label>
            <textarea id="highlights" name="highlights" rows={4} defaultValue={report.highlights} placeholder="e.g. Great consistency: 11 of 12 sessions. Squat technique is much more confident." className={field} />
          </div>
          <div>
            <label htmlFor="next_focus" className={label}>Focus for next month</label>
            <textarea id="next_focus" name="next_focus" rows={3} defaultValue={report.nextFocus} placeholder="e.g. Add a third weekly session; walk 20 minutes on rest days." className={field} />
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="include_projections" defaultChecked={report.includeProjections} className="mt-0.5 h-5 w-5 accent-orange-700" />
            Include projections (only shown where there is enough data; worded as an estimate, not a promise)
          </label>
          {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
          {state?.saved ? <p role="status" className="text-sm text-zinc-800">Saved — the preview below is updated.</p> : null}
          <div className="flex flex-wrap gap-2">
            <button type="submit" name="intent" value="save" disabled={pending} className={secondaryButton}>Save and preview</button>
            <button type="submit" name="intent" value="final" disabled={pending} className={primaryButton}>Reviewed — mark as final</button>
          </div>
        </form>
      )}
      {!final ? (
        <form action={deleteReportDraft}>
          <input type="hidden" name="id" value={report.id} />
          <input type="hidden" name="client_id" value={report.clientId} />
          <button type="submit" className="text-sm text-red-800 underline">Delete draft</button>
        </form>
      ) : null}
    </div>
  );
}
