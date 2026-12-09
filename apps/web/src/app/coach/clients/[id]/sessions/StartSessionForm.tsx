"use client";
import { useActionState, useState } from "react";
import { startBuiltSession, startSession } from "@/app/coach/clients/session-actions";
import { field, label, primaryButton } from "@/components/ui";
import { DayBuilder } from "../programmes/[pid]/DayBuilder";
import type { ExerciseOption } from "../programmes/[pid]/AddItemForm";

type Mode = "build" | "programme" | "free";

export function StartSessionForm({
  clientId,
  programme,
  days,
  appointmentId,
  options,
}: {
  clientId: string;
  programme: { id: string; title: string; environment: string | null } | null;
  days: string[];
  appointmentId?: string;
  options: ExerciseOption[];
}) {
  const [state, action, pending] = useActionState(startSession, undefined);
  const hasProgramme = Boolean(programme && days.length);
  const [mode, setMode] = useState<Mode>("build");
  const [presence, setPresence] = useState("in_person");
  const [environment, setEnvironment] = useState(programme?.environment ?? "gym");

  const modes: { key: Mode; title: string; hint: string }[] = [
    { key: "build", title: "Build today's workout", hint: "Name the day, then warm-up, main workout, warm-down" },
    ...(hasProgramme ? [{ key: "programme" as Mode, title: "A day from the programme", hint: programme!.title }] : []),
    { key: "free", title: "Free session", hint: "Add exercises as you go" },
  ];

  const whereFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor="coach_presence" className={label}>Coaching</label>
        <select id="coach_presence" name="coach_presence" className={field} value={presence} onChange={(e) => setPresence(e.target.value)}>
          <option value="in_person">In person</option>
          <option value="remote">Remote</option>
          <option value="client_led">Client on their own</option>
        </select>
      </div>
      <div>
        <label htmlFor="environment" className={label}>Where</label>
        <select id="environment" name="environment" className={field} value={environment} onChange={(e) => setEnvironment(e.target.value)}>
          <option value="gym">Gym</option>
          <option value="home">Home</option>
          <option value="outdoor">Outdoor</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="mt-3 flex flex-col gap-4">
      <fieldset>
        <legend className={label}>What are you doing today?</legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-3">
          {modes.map((m) => {
            const on = mode === m.key;
            return (
              <label
                key={m.key}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border-2 px-3 py-3 ${on ? "border-orange-600 bg-orange-50" : "border-zinc-300 bg-white hover:border-zinc-950"}`}
              >
                <input type="radio" name="start_mode" value={m.key} checked={on} onChange={() => setMode(m.key)} className="mt-1 h-5 w-5 accent-orange-700" />
                <span>
                  <span className="block text-sm font-bold text-zinc-950">{m.title}</span>
                  <span className="block text-xs text-zinc-700">{m.hint}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {mode === "build" ? (
        <DayBuilder
          key="build"
          options={options}
          defaultDay=""
          forSession
          onSave={(dayLabel, items, bodyParts, scheduleAt) => startBuiltSession({ clientId, dayLabel, presence, environment, appointmentId, bodyParts, items, scheduleAt })}
        >
          {whereFields}
        </DayBuilder>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="client_id" value={clientId} />
          {appointmentId ? <input type="hidden" name="appointment_id" value={appointmentId} /> : null}
          {mode === "programme" && programme ? (
            <div>
              <label htmlFor="plan_day" className={label}>Which day?</label>
              <select id="plan_day" name="plan_day" className={field} defaultValue={`${programme.id}|${days[0]}`}>
                {days.map((d) => <option key={d} value={`${programme.id}|${d}`}>{programme.title} — {d}</option>)}
              </select>
            </div>
          ) : (
            <input type="hidden" name="plan_day" value="free" />
          )}
          {whereFields}
          {state?.error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{state.error}</p> : null}
          <button type="submit" disabled={pending} className={`${primaryButton} self-start`}>{pending ? "Starting…" : "Start session"}</button>
        </form>
      )}
    </div>
  );
}
