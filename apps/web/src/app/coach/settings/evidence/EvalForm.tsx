"use client";
import { useActionState } from "react";
import { startEval, type EvalState } from "../evidence-actions";
import { field, label, primaryButton } from "@/components/ui";

export function EvalForm() {
  const [state, action, pending] = useActionState<EvalState, FormData>(startEval, undefined);
  return (
    <form action={action} className="mt-3 flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor="library" className={label}>Evidence to use</label>
        <select id="library" name="library" defaultValue="proposed_and_approved" className={field}>
          <option value="proposed_and_approved">Dry run: proposed + approved cards</option>
          <option value="approved">Approved cards only (sign-off run)</option>
        </select>
      </div>
      <button type="submit" disabled={pending} className={primaryButton}>{pending ? "Starting…" : "Run the 50 questions"}</button>
      {state?.error ? <p role="alert" className="w-full text-sm text-red-700">{state.error}</p> : null}
      {state?.started ? <p className="w-full text-sm text-emerald-800">Started. It takes a few minutes; refresh this page to see the report.</p> : null}
    </form>
  );
}
