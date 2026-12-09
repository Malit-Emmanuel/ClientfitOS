"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SetStatus } from "@/lib/sessions";
import { saveSession, skipSession, stopForRedFlag, type SetInput } from "@/app/coach/clients/session-actions";
import { field, label, primaryButton, secondaryButton } from "@/components/ui";
import { ExercisePicker } from "@/components/ExercisePicker";
import { PHASES, PHASE_KEYS, phaseOf, type Phase } from "@/lib/phases";
import { SessionTimer } from "./SessionTimer";

interface ExerciseOpt { id: string; label: string; group: string | null; search: string; cue: string | null; safety: string | null }
interface SessionState { id: string; readiness: number | null; sessionRpe: number | null; durationMin: number | null; painReported: boolean; coachNotes: string | null; clientFeedback: string | null }

const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
const STATUS_STYLE: Record<SetStatus, string> = {
  planned: "border-zinc-300 bg-white",
  completed: "border-emerald-600 bg-emerald-50",
  modified: "border-amber-500 bg-amber-50",
  skipped: "border-zinc-300 bg-zinc-100 opacity-70",
};

export function SessionLogger({ clientId, session, initialSets, exercises, bodyParts = [], startedAt, extraMin = 0 }: { startedAt?: string; extraMin?: number; clientId: string; session: SessionState; initialSets: SetInput[]; exercises: ExerciseOpt[]; bodyParts?: string[] }) {
  const router = useRouter();
  const [sets, setSets] = useState<SetInput[]>(initialSets);
  const [meta, setMeta] = useState(session);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [addEx, setAddEx] = useState("");
  const [swapping, setSwapping] = useState<string | null>(null);
  const [showStop, setShowStop] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const unmarked = sets.filter((s) => s.status === "planned").length;
  const exMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);
  // Isolation: a workout built for today's body parts only offers those (plus warm-up, full body and core).
  const pickable = useMemo(() => {
    if (bodyParts.length === 0) return exercises;
    const allowed = new Set([...bodyParts, "warm_up", "full_body", "core"]);
    return exercises.filter((e) => e.group !== null && allowed.has(e.group));
  }, [exercises, bodyParts]);
  const order = [...new Set(sets.map((s) => s.exerciseId))];
  const phaseFor = (exId: string) => phaseOf(sets.find((s) => s.exerciseId === exId)?.phase);
  const phaseGroups = PHASE_KEYS.map((ph) => ({ phase: ph, ids: order.filter((exId) => phaseFor(exId) === ph) })).filter((g) => g.ids.length > 0);
  const [addPhase, setAddPhase] = useState<Phase>("main");

  const update = (idx: number, patch: Partial<SetInput>) => setSets((all) => all.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  const markDone = (idx: number) => {
    const s = sets[idx];
    const plannedReps = s.plannedReps && /^\d+$/.test(s.plannedReps) ? Number(s.plannedReps) : null;
    const reps = s.reps ?? plannedReps;
    const loadKg = s.loadKg ?? s.plannedLoadKg;
    const changed = (plannedReps !== null && reps !== plannedReps) || (s.plannedLoadKg !== null && loadKg !== s.plannedLoadKg) || !!s.substitutedFrom;
    update(idx, { reps, loadKg, status: changed ? "modified" : "completed" });
  };
  const addSet = (exerciseId: string, phase?: Phase) =>
    setSets((all) => {
      const same = all.filter((s) => s.exerciseId === exerciseId);
      const last = same[same.length - 1];
      return [...all, { phase: phase ?? last?.phase ?? "main", exerciseId, setNumber: (last?.setNumber ?? 0) + 1, plannedReps: null, plannedLoadKg: null, reps: last?.reps ?? null, loadKg: last?.loadKg ?? null, durationS: null, distanceM: null, rpe: null, status: "planned", substitutedFrom: null, notes: null }];
    });
  const substitute = (fromId: string, toId: string) =>
    setSets((all) => all.map((s) => (s.exerciseId === fromId && s.status === "planned" ? { ...s, exerciseId: toId, substitutedFrom: s.substitutedFrom ?? fromId } : s)));

  // --- Keep going with the screen off: keep it awake where allowed, and save as you go. ---
  const live = !!startedAt;
  const latest = useRef({ sets, meta });
  useEffect(() => {
    latest.current = { sets, meta };
  }, [sets, meta]);
  const inflight = useRef<Promise<unknown> | null>(null);
  const dirty = useRef(false);
  const [autoNote, setAutoNote] = useState<string | null>(null);
  const [awake, setAwake] = useState<boolean | null>(null);

  const autosave = useCallback(async () => {
    if (!live || !dirty.current || inflight.current) return;
    dirty.current = false;
    const { sets: s, meta: m } = latest.current;
    const p = saveSession({ sessionId: m.id, finish: false, readiness: m.readiness, sessionRpe: m.sessionRpe, durationMin: m.durationMin, painReported: m.painReported, coachNotes: m.coachNotes, clientFeedback: m.clientFeedback, sets: s });
    inflight.current = p;
    try {
      const r = await p;
      if (r.error) {
        dirty.current = true;
        setAutoNote(r.error);
        if (/ended|finished/.test(r.error)) router.refresh();
      } else setAutoNote(`Saved automatically at ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`);
    } catch {
      dirty.current = true;
      setAutoNote("Not saved yet: no connection. It will try again.");
    } finally {
      inflight.current = null;
    }
  }, [live, router]);

  // Save a few seconds after each change.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    dirty.current = true;
    const t = setTimeout(autosave, 3000);
    return () => clearTimeout(t);
  }, [sets, meta, autosave]);

  // Screen wake lock, renewed when the page comes back; save at once when the page is hidden.
  useEffect(() => {
    if (!live) return;
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    const getLock = async () => {
      if (!nav.wakeLock || document.visibilityState !== "visible") return setAwake(nav.wakeLock ? null : false);
      try {
        lock = await nav.wakeLock.request("screen");
        setAwake(true);
      } catch {
        setAwake(false);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        getLock();
        router.refresh();
      } else autosave();
    };
    const onOnline = () => autosave();
    getLock();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("pagehide", autosave);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pagehide", autosave);
      lock?.release().catch(() => {});
    };
  }, [live, autosave, router]);

  async function save(finish: boolean, skipRest = false) {
    if (inflight.current) await inflight.current.catch(() => {});
    dirty.current = false;
    const toSave = skipRest ? sets.map((s) => (s.status === "planned" ? { ...s, status: "skipped" as const } : s)) : sets;
    if (skipRest) setSets(toSave);
    setConfirmEnd(false);
    setBusy(true);
    setError(null);
    setSaved(null);
    // Duration defaults to the time since the session started.
    const elapsed = startedAt ? Math.round((Date.now() - new Date(startedAt).getTime()) / 60_000) : null;
    const durationMin = meta.durationMin ?? (finish && elapsed ? Math.min(600, Math.max(1, elapsed)) : null);
    const result = await saveSession({ sessionId: meta.id, finish, readiness: meta.readiness, sessionRpe: meta.sessionRpe, durationMin, painReported: meta.painReported, coachNotes: meta.coachNotes, clientFeedback: meta.clientFeedback, sets: toSave });
    setBusy(false);
    if (result.error) {
      setError(result.error);
      if (skipRest) router.refresh();
      return;
    }
    if (finish) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      router.refresh();
    } else {
      setSaved("Saved.");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {live ? (
        <p className="-mb-2 text-xs text-zinc-600">
          {awake ? "Screen stays on during the session. " : "The countdown keeps running if the screen goes off. "}
          {autoNote ?? "Changes save automatically."}
        </p>
      ) : null}
      {startedAt ? <SessionTimer sessionId={meta.id} startedAt={startedAt} initialExtraMin={extraMin} busy={busy} onTimeUp={() => save(true, true)} onFinish={() => (unmarked ? setConfirmEnd(true) : save(true))} /> : null}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label htmlFor="readiness" className={label}>Readiness (1–5)</label>
          <select id="readiness" value={meta.readiness ?? ""} onChange={(e) => setMeta({ ...meta, readiness: numOrNull(e.target.value) })} className={field}>
            <option value="">—</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}{n === 1 ? " very low" : n === 5 ? " great" : ""}</option>)}
          </select>
        </div>
        <label className="col-span-1 flex items-end gap-2 pb-2 text-sm sm:col-span-3">
          <input type="checkbox" checked={meta.painReported} onChange={(e) => setMeta({ ...meta, painReported: e.target.checked })} className="h-5 w-5 accent-amber-600" />
          Client reports pain or unusual symptoms
        </label>
      </div>

      <button type="button" onClick={() => setShowStop((v) => !v)} className="self-start rounded-lg border-2 border-red-600 px-4 py-2 text-sm font-bold text-red-700">
        Stop: red-flag symptom
      </button>
      {showStop ? (
        <form action={stopForRedFlag} className="flex flex-col gap-2 rounded-xl border-2 border-red-600 bg-red-50 p-4">
          <input type="hidden" name="session_id" value={meta.id} />
          <p className="text-sm font-semibold text-red-950">Chest pain, fainting, severe breathlessness, dizziness or anything that seems seriously wrong: stop now. If it is an emergency call 999 or 112 first.</p>
          <label htmlFor="what_happened" className="text-sm font-medium text-red-950">What happened (brief, factual)</label>
          <textarea id="what_happened" name="what_happened" rows={2} maxLength={1000} className={field} />
          <button type="submit" className="theme-fixed self-start rounded-lg bg-red-700 px-4 py-2 text-sm font-bold text-white">Stop session and record incident</button>
        </form>
      ) : null}

      {phaseGroups.map((g) => (
        <div key={g.phase} className="flex flex-col gap-3">
          {phaseGroups.length > 1 || g.phase !== "main" ? (
            <h2 className="display border-b-2 border-zinc-950 pb-1 text-lg text-zinc-950">{PHASES[g.phase].en}</h2>
          ) : null}
      {g.ids.map((exId) => {
        const ex = exMap.get(exId);
        const rows = sets.map((s, i) => ({ s, i })).filter(({ s }) => s.exerciseId === exId);
        const firstSub = rows.find(({ s }) => s.substitutedFrom)?.s.substitutedFrom;
        return (
          <section key={exId} className="rounded-xl border border-zinc-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold text-zinc-900">
                  {rows[0]?.s.superset ? <span className="theme-fixed mr-1.5 rounded bg-orange-600 px-1.5 text-xs font-bold text-zinc-950" title="Superset">{rows[0].s.superset}</span> : null}
                  {ex?.label ?? "Exercise"}
                </h2>
                {firstSub ? <p className="text-xs text-amber-900">Instead of {exMap.get(firstSub)?.label}</p> : null}
                {ex?.cue ? <p className="text-xs text-zinc-700">{ex.cue}</p> : null}
                {ex?.safety ? <p className="text-xs text-amber-900">Safety: {ex.safety}</p> : null}
              </div>
              <button type="button" onClick={() => setSwapping(swapping === exId ? null : exId)} className="rounded-full border border-zinc-300 px-3 py-1 text-xs font-semibold text-zinc-800 hover:border-zinc-950">
                {swapping === exId ? "Cancel swap" : "Swap exercise"}
              </button>
            </div>
            {swapping === exId ? (
              <div className="mt-2">
                <ExercisePicker
                  compact
                  label="Swap to"
                  value=""
                  onChange={(to) => { substitute(exId, to); setSwapping(null); }}
                  options={pickable.filter((e) => e.id !== exId)}
                />
              </div>
            ) : null}
            <div className="mt-2 flex flex-col gap-2">
              {rows.map(({ s, i }) => (
                <div key={s.id ?? `new-${i}`} className={`grid grid-cols-[2.5rem_1fr_1fr_1fr] items-center gap-2 rounded-lg border p-2 sm:grid-cols-[3rem_1fr_1fr_1fr_auto] ${STATUS_STYLE[s.status]}`}>
                  <span className="text-sm font-semibold">#{s.setNumber}</span>
                  <input aria-label="Reps done" inputMode="numeric" placeholder={s.plannedReps ? (/^\d+$/.test(s.plannedReps) ? `${s.plannedReps} reps` : s.plannedReps) : "reps"} value={s.reps ?? ""} onChange={(e) => update(i, { reps: numOrNull(e.target.value) })} className="w-full rounded border border-zinc-300 px-2 py-2 text-base" />
                  <input aria-label="Load in kg" inputMode="decimal" placeholder={s.plannedLoadKg !== null ? `${s.plannedLoadKg} kg` : "kg"} value={s.loadKg ?? ""} onChange={(e) => update(i, { loadKg: numOrNull(e.target.value) })} className="w-full rounded border border-zinc-300 px-2 py-2 text-base" />
                  <input aria-label="RPE" inputMode="decimal" placeholder="RPE" value={s.rpe ?? ""} onChange={(e) => update(i, { rpe: numOrNull(e.target.value) })} className="w-full rounded border border-zinc-300 px-2 py-2 text-base" />
                  <div className="col-span-4 flex gap-2 sm:col-span-1">
                    <button type="button" onClick={() => markDone(i)} className="theme-fixed flex-1 rounded bg-orange-700 px-3 py-2 text-sm font-semibold text-white">Done</button>
                    <button type="button" onClick={() => update(i, { status: "skipped" })} className="rounded border border-zinc-300 px-3 py-2 text-sm">Skip</button>
                    {s.status !== "planned" ? <button type="button" onClick={() => update(i, { status: "planned" })} className="rounded px-2 py-2 text-xs underline">Undo</button> : null}
                  </div>
                </div>
              ))}
              <button type="button" onClick={() => addSet(exId)} className="self-start text-sm text-orange-800 underline">+ Add a set</button>
            </div>
          </section>
        );
      })}
        </div>
      ))}

      <div className="flex flex-col gap-2">
        <ExercisePicker compact label="Add another exercise" value={addEx} onChange={setAddEx} options={pickable} />
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="add_phase" className="text-sm text-zinc-800">to</label>
          <select id="add_phase" value={addPhase} onChange={(e) => setAddPhase(e.target.value as Phase)} className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-900">
            {PHASE_KEYS.map((k) => <option key={k} value={k}>{PHASES[k].en}</option>)}
          </select>
          <button type="button" disabled={!addEx} onClick={() => { addSet(addEx, addPhase); setAddEx(""); }} className={secondaryButton}>
            {addEx ? "Add to this session" : "Choose an exercise first"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="session_rpe" className={label}>Session RPE (1–10)</label>
          <input id="session_rpe" inputMode="decimal" value={meta.sessionRpe ?? ""} onChange={(e) => setMeta({ ...meta, sessionRpe: numOrNull(e.target.value) })} className={field} />
        </div>
        <div>
          <label htmlFor="duration" className={label}>Duration (min)</label>
          <input id="duration" inputMode="numeric" value={meta.durationMin ?? ""} onChange={(e) => setMeta({ ...meta, durationMin: numOrNull(e.target.value) })} className={field} />
        </div>
      </div>
      <div>
        <label htmlFor="coach_notes" className={label}>Coach notes</label>
        <textarea id="coach_notes" rows={2} value={meta.coachNotes ?? ""} onChange={(e) => setMeta({ ...meta, coachNotes: e.target.value })} className={field} />
      </div>
      <div>
        <label htmlFor="client_feedback" className={label}>Client feedback</label>
        <textarea id="client_feedback" rows={2} value={meta.clientFeedback ?? ""} onChange={(e) => setMeta({ ...meta, clientFeedback: e.target.value })} className={field} />
      </div>

      {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
      {saved ? <p role="status" className="text-sm text-orange-800">{saved}</p> : null}
      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-zinc-200 bg-white py-3">
        <button type="button" disabled={busy} onClick={() => save(false)} className={secondaryButton}>Save progress</button>
        <button type="button" disabled={busy} onClick={() => (unmarked ? setConfirmEnd(true) : save(true))} className={primaryButton}>End session</button>
      </div>
      {confirmEnd ? (
        <div role="alertdialog" aria-label="End session" className="fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md flex-col gap-2 rounded-xl border-2 border-orange-600 bg-white p-3 shadow-xl">
          <p className="text-sm text-zinc-900">{unmarked} set{unmarked === 1 ? " is" : "s are"} not marked yet. End the session anyway? {unmarked === 1 ? "It" : "They"} will be saved as skipped.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => save(true, true)} className={primaryButton}>End session anyway</button>
            <button type="button" onClick={() => setConfirmEnd(false)} className={secondaryButton}>Keep training</button>
          </div>
        </div>
      ) : null}
      <form action={skipSession} className="flex flex-wrap items-end gap-2 border-t border-zinc-200 pt-3">
        <input type="hidden" name="session_id" value={meta.id} />
        <div className="flex-1">
          <label htmlFor="skip_reason" className={label}>Session didn&apos;t happen? Reason (only if the client wants to share)</label>
          <input id="skip_reason" name="skip_reason" maxLength={300} className={field} />
        </div>
        <button type="submit" className={secondaryButton}>Mark as skipped</button>
      </form>
      <input type="hidden" value={clientId} readOnly />
    </div>
  );
}
