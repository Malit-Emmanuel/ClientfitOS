"use client";
import { useEffect, useRef, useState } from "react";
import { extendSession } from "@/app/coach/clients/session-actions";
import { primaryButton, secondaryButton } from "@/components/ui";

export const LIMIT_MIN = 120;
export const ANSWER_MIN = 2;
export const MAX_EXTRA_MIN = 30;

const clock = (ms: number) => {
  const t = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = t % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
};

function beep() {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [0, 0.35, 0.7].forEach((at) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = 880;
      g.gain.value = 0.15;
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + at);
      o.stop(ctx.currentTime + at + 0.2);
    });
    navigator.vibrate?.([300, 150, 300]);
  } catch {
    // Sound is a nice-to-have; the on-screen question is what matters.
  }
}

/**
 * Countdown from 2 hours. At 0 it asks whether to stop: no answer in 2 minutes ends the session;
 * otherwise up to 30 extra minutes can be added once, and the session ends when they run out.
 */
export function SessionTimer({ sessionId, startedAt, initialExtraMin, onTimeUp, onFinish, busy }: {
  sessionId: string;
  startedAt: string;
  initialExtraMin: number;
  /** Saves the sets logged so far and ends the session. */
  onTimeUp: () => void;
  /** "Finished early" button: the client can stop whenever they are done. */
  onFinish: () => void;
  busy: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [extra, setExtra] = useState(initialExtraMin);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const ended = useRef(false);
  const beeped = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const start = new Date(startedAt).getTime();
  const limitAt = start + LIMIT_MIN * 60_000;
  const extraEnd = limitAt + extra * 60_000;
  const asking = extra === 0 && now >= limitAt;
  const answerLeft = limitAt + ANSWER_MIN * 60_000 - now;
  const over = extra > 0 ? now >= extraEnd : answerLeft <= 0;

  useEffect(() => {
    if (asking && !beeped.current) {
      beeped.current = true;
      beep();
    }
  }, [asking]);

  useEffect(() => {
    if (over && !ended.current && !busy) {
      ended.current = true;
      onTimeUp();
    }
  }, [over, busy, onTimeUp]);

  async function addTime(min: number) {
    setSaving(true);
    setError(null);
    const r = await extendSession(sessionId, min);
    setSaving(false);
    if (r.error) return setError(r.error);
    setExtra(r.extraMin ?? min);
  }

  const left = extra > 0 ? extraEnd - now : limitAt - now;
  const low = !asking && left < 10 * 60_000;

  return (
    <>
      <div className={`theme-fixed sticky top-0 z-20 flex items-center justify-between gap-3 rounded-2xl px-4 py-3 ${low || asking ? "bg-orange-600 text-zinc-950" : "bg-zinc-950 text-white"}`} role="timer" aria-live="off">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">{over ? "Time is up" : asking ? "2 hours are up" : extra > 0 ? `Extra time (+${extra} min)` : "Time left"}</p>
          <p className="display text-4xl leading-none tabular-nums">{asking ? clock(answerLeft) : clock(left)}</p>
        </div>
        <div className="flex flex-col items-end gap-1 text-right">
          <button type="button" disabled={busy || over} onClick={onFinish} className="rounded-full border-2 border-current px-3 py-1.5 text-xs font-bold uppercase tracking-wide hover:opacity-80 disabled:opacity-50">Finished? End now</button>
          <p className="max-w-[12rem] text-[11px] opacity-80">{extra > 0 ? "Ends when extra time runs out." : "Stop any time within 2 hours."}</p>
        </div>
      </div>

      {asking && !over ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" role="alertdialog" aria-modal="true" aria-labelledby="timeup-title">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
            <h2 id="timeup-title" className="display text-3xl text-zinc-950">2 hours are up</h2>
            <p className="mt-1 text-sm text-zinc-800">Does the client want to stop? If nobody answers, the session ends by itself in <strong className="tabular-nums">{clock(answerLeft).slice(2)}</strong>.</p>
            <div className="mt-4 flex flex-col gap-2">
              <button type="button" disabled={busy || saving} onClick={() => { ended.current = true; onTimeUp(); }} className={primaryButton}>Stop and end the session</button>
              <p className="mt-2 text-sm font-semibold text-zinc-900">Keep going for:</p>
              <div className="grid grid-cols-3 gap-2">
                {[10, 20, 30].map((m) => (
                  <button key={m} type="button" disabled={saving || busy} onClick={() => addTime(m)} className={secondaryButton}>+{m} min</button>
                ))}
              </div>
              {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
