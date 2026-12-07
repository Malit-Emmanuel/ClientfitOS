"use client";
import { useActionState } from "react";
import { bookAppointment } from "./actions";
import { field, label, primaryButton } from "@/components/ui";

export function BookingForm({ clients, defaultClient, defaultDate }: { clients: { id: string; preferred_name: string }[]; defaultClient?: string; defaultDate: string }) {
  const [state, action, pending] = useActionState(bookAppointment, undefined);
  return (
    <form action={action} className="mt-3 flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="client_id" className={label}>Client *</label>
          <select id="client_id" name="client_id" required defaultValue={defaultClient ?? ""} className={field}>
            <option value="" disabled>Choose…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.preferred_name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="date" className={label}>Date *</label>
          <input id="date" name="date" type="date" required defaultValue={defaultDate} className={field} />
        </div>
        <div>
          <label htmlFor="time" className={label}>Start time *</label>
          <input id="time" name="time" type="time" required defaultValue="06:00" className={field} />
        </div>
        <div>
          <label htmlFor="duration_min" className={label}>Length (minutes)</label>
          <select id="duration_min" name="duration_min" defaultValue="60" className={field}>
            {[30, 45, 60, 75, 90, 120].map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="repeat_weeks" className={label}>Repeat weekly</label>
          <select id="repeat_weeks" name="repeat_weeks" defaultValue="1" className={field}>
            <option value="1">Just once</option>
            {[2, 4, 6, 8, 12].map((n) => <option key={n} value={n}>For {n} weeks</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="environment" className={label}>Where</label>
          <select id="environment" name="environment" defaultValue="gym" className={field}>
            <option value="gym">Gym</option>
            <option value="home">Home</option>
            <option value="outdoor">Outdoor</option>
          </select>
        </div>
        <div>
          <label htmlFor="location_note" className={label}>Place</label>
          <input id="location_note" name="location_note" maxLength={200} placeholder="e.g. Hermes Gym, Karura Forest gate C" className={field} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="notes" className={label}>Notes</label>
          <input id="notes" name="notes" maxLength={500} className={field} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="allow_overlap" className="h-5 w-5 accent-emerald-700" /> Allow overlap with another booking (e.g. small group)
      </label>
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Booking…" : "Book"}</button>
    </form>
  );
}
