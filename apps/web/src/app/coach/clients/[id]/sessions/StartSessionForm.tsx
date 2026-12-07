"use client";
import { useActionState } from "react";
import { startSession } from "@/app/coach/clients/session-actions";
import { field, label, primaryButton } from "@/components/ui";

export function StartSessionForm({ clientId, programme, days, appointmentId }: { clientId: string; programme: { id: string; title: string; environment: string | null } | null; days: string[]; appointmentId?: string }) {
  const [state, action, pending] = useActionState(startSession, undefined);
  return (
    <form action={action} className="mt-3 flex flex-col gap-4">
      <input type="hidden" name="client_id" value={clientId} />
      {appointmentId ? <input type="hidden" name="appointment_id" value={appointmentId} /> : null}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <label htmlFor="plan_day" className={label}>What are you doing today?</label>
          <select id="plan_day" name="plan_day" className={field} defaultValue={programme && days[0] ? `${programme.id}|${days[0]}` : "free"}>
            {programme ? days.map((d) => <option key={d} value={`${programme.id}|${d}`}>{programme.title} — {d}</option>) : null}
            <option value="free">Free session (not from a programme)</option>
          </select>
        </div>
        <div>
          <label htmlFor="coach_presence" className={label}>Coaching</label>
          <select id="coach_presence" name="coach_presence" className={field} defaultValue="in_person">
            <option value="in_person">In person</option>
            <option value="remote">Remote</option>
            <option value="client_led">Client on their own</option>
          </select>
        </div>
        <div>
          <label htmlFor="environment" className={label}>Where</label>
          <select id="environment" name="environment" className={field} defaultValue={programme?.environment ?? "gym"}>
            <option value="gym">Gym</option>
            <option value="home">Home</option>
            <option value="outdoor">Outdoor</option>
          </select>
        </div>
      </div>
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Starting…" : "Start session"}</button>
    </form>
  );
}
