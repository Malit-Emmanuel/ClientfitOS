"use client";
import { useActionState } from "react";
import { createClientRecord } from "../actions";
import { field, label, primaryButton } from "@/components/ui";

export function NewClientForm() {
  const [state, action, pending] = useActionState(createClientRecord, undefined);
  return (
    <form action={action} className="flex flex-col gap-4">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-base font-semibold text-zinc-900">About the client</legend>
        <div>
          <label htmlFor="preferred_name" className={label}>Preferred name *</label>
          <input id="preferred_name" name="preferred_name" required maxLength={80} className={field} />
        </div>
        <div>
          <label htmlFor="full_name" className={label}>Full name</label>
          <input id="full_name" name="full_name" maxLength={120} className={field} />
        </div>
        <div>
          <label htmlFor="date_of_birth" className={label}>Date of birth *</label>
          <input id="date_of_birth" name="date_of_birth" type="date" required className={field} />
        </div>
        <div>
          <label htmlFor="sex" className={label}>Sex (optional)</label>
          <select id="sex" name="sex" className={field} defaultValue="">
            <option value="">Not recorded</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
            <option value="prefer_not_to_say">Prefers not to say</option>
          </select>
        </div>
        <div>
          <label htmlFor="phone" className={label}>Phone</label>
          <input id="phone" name="phone" type="tel" maxLength={30} className={field} />
        </div>
        <div>
          <label htmlFor="email" className={label}>Email</label>
          <input id="email" name="email" type="email" maxLength={120} className={field} />
        </div>
        <div>
          <label htmlFor="preferred_language" className={label}>Preferred language</label>
          <select id="preferred_language" name="preferred_language" className={field} defaultValue="en">
            <option value="en">English</option>
            <option value="sw">Kiswahili</option>
          </select>
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-base font-semibold text-zinc-900">Emergency contact (optional)</legend>
        <div>
          <label htmlFor="emergency_contact_name" className={label}>Name</label>
          <input id="emergency_contact_name" name="emergency_contact_name" maxLength={120} className={field} />
        </div>
        <div>
          <label htmlFor="emergency_contact_phone" className={label}>Phone</label>
          <input id="emergency_contact_phone" name="emergency_contact_phone" type="tel" maxLength={30} className={field} />
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-base font-semibold text-zinc-900">Coaching context</legend>
        <div>
          <label htmlFor="training_history" className={label}>Training history</label>
          <textarea id="training_history" name="training_history" rows={3} maxLength={2000} className={field} />
        </div>
        <div>
          <label htmlFor="schedule_notes" className={label}>Schedule and availability</label>
          <textarea id="schedule_notes" name="schedule_notes" rows={2} maxLength={1000} className={field} />
        </div>
        <div>
          <label htmlFor="coaching_style_notes" className={label}>Preferred coaching style</label>
          <textarea id="coaching_style_notes" name="coaching_style_notes" rows={2} maxLength={1000} className={field} />
        </div>
        <p className="text-xs text-zinc-500">Don&apos;t record diagnoses, medicines or medical documents here.</p>
      </fieldset>

      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Saving…" : "Save client"}</button>
    </form>
  );
}
