"use client";
import { useActionState } from "react";
import { activateProgramme } from "@/app/coach/clients/programme-actions";
import { primaryButton } from "@/components/ui";

export function ActivateButton({ programmeId, ready }: { programmeId: string; ready: boolean }) {
  const [state, action, pending] = useActionState(activateProgramme, undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="programme_id" value={programmeId} />
      <button type="submit" disabled={pending} className={primaryButton}>{pending ? "Activating…" : "Approve and activate"}</button>
      {!ready ? <p className="text-xs text-amber-900">Activation needs the required consents and a valid PAR-Q+ clearance.</p> : null}
      {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
    </form>
  );
}
