"use client";
import { useActionState } from "react";
import { enableQuestionnaire } from "@/app/coach/settings/questionnaire-actions";
import { card, field, label, primaryButton } from "@/components/ui";

export function EnableForm({ id, permission }: { id: string; permission: string }) {
  const [state, action, pending] = useActionState(enableQuestionnaire, undefined);
  return (
    <form action={action} className={`${card} flex flex-col gap-3`}>
      <input type="hidden" name="id" value={id} />
      <h2 className="display text-xl text-zinc-950 lg:text-2xl">Switch on</h2>
      <div>
        <label htmlFor="permission_reference" className={label}>Permission received from the PAR-Q+ Collaboration</label>
        <input id="permission_reference" name="permission_reference" defaultValue={permission} placeholder="e.g. Email from PAR-Q+ Collaboration, 12 Jan 2027, ref …" className={field} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="confirm" className="mt-0.5 h-5 w-5 accent-orange-700" />
        I confirm this written permission covers showing the PAR-Q+ in ClientFit OS for my coaching business.
      </label>
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
      <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>Switch on digital PAR-Q+</button>
    </form>
  );
}
