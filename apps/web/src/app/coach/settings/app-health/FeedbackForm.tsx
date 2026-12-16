"use client";
import { useActionState } from "react";
import { field, label, primaryButton } from "@/components/ui";
import { sendFeedback, type FeedbackState } from "./actions";

export function FeedbackForm() {
  const [state, action, pending] = useActionState<FeedbackState, FormData>(sendFeedback, undefined);
  return (
    <form action={action} className="flex flex-col gap-3">
      <div>
        <label htmlFor="fb-page" className={label}>Which page? (optional)</label>
        <input id="fb-page" name="page" className={field} placeholder="e.g. /coach/calendar" maxLength={200} />
      </div>
      <div>
        <label htmlFor="fb-message" className={label}>What went wrong, or what would make the app better?</label>
        <textarea id="fb-message" name="message" required minLength={5} maxLength={1000} rows={4} className={field} />
        <p className="mt-1 text-xs text-zinc-600">Please don&apos;t include client names or health details. Emails and phone numbers are removed automatically.</p>
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>{pending ? "Sending…" : "Send"}</button>
        {state?.ok ? <p role="status" className="text-sm text-green-800">Thank you, it has been recorded.</p> : null}
        {state?.error ? <p role="alert" className="text-sm text-red-800">{state.error}</p> : null}
      </div>
    </form>
  );
}
