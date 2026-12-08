"use client";
import { useState } from "react";
import { fmt, ticks } from "./format";

export interface Bar {
  label: string;
  value: number;
}

const W = 380;
const H = 170;
const M = { top: 14, right: 8, bottom: 26, left: 40 };
const SERIES = "#c2410c";

export function BarChart({ title, unit, bars, note }: { title: string; unit: string; bars: Bar[]; note?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const yt = ticks(0, Math.max(1, ...bars.map((b) => b.value)));
  const yMax = yt[yt.length - 1];
  const slot = (W - M.left - M.right) / Math.max(1, bars.length);
  const bw = Math.max(4, slot - 2 * 2 - 6);
  const y = (v: number) => M.top + (1 - v / yMax) * (H - M.top - M.bottom);
  const base = H - M.bottom;
  const h = hover !== null ? bars[hover] : null;

  return (
    <figure className="theme-fixed flex flex-col gap-2 rounded-2xl bg-white p-3">
      <figcaption className="text-sm font-semibold text-zinc-900">{title}</figcaption>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title}: ${bars.map((b) => `${b.label} ${fmt(b.value, unit)}`).join(", ")}`}>
          {yt.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke="#e4e4e7" />
              <text x={M.left - 6} y={y(v)} textAnchor="end" dominantBaseline="middle" fontSize={12} fill="#52525b">{fmt(v, "")}</text>
            </g>
          ))}
          {bars.map((b, i) => {
            const cx = M.left + slot * i + slot / 2;
            const top = y(b.value);
            const height = base - top;
            const r = Math.min(4, height);
            const x0 = cx - bw / 2;
            const d = height <= 0 ? "" : `M${x0},${base} L${x0},${top + r} Q${x0},${top} ${x0 + r},${top} L${x0 + bw - r},${top} Q${x0 + bw},${top} ${x0 + bw},${top + r} L${x0 + bw},${base} Z`;
            return (
              <g key={i} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
                <rect x={M.left + slot * i} y={M.top} width={slot} height={base - M.top} fill="transparent" />
                {d ? <path d={d} fill={SERIES} opacity={hover === null || hover === i ? 1 : 0.55} /> : null}
                {i % Math.ceil(bars.length / 4) === 0 ? (
                  <text x={cx} y={H - 8} textAnchor="middle" fontSize={12} fill="#52525b">{b.label}</text>
                ) : null}
              </g>
            );
          })}
          <line x1={M.left} x2={W - M.right} y1={base} y2={base} stroke="#a1a1aa" />
        </svg>
        {h ? (
          <div className="theme-fixed pointer-events-none absolute top-0 rounded-md bg-zinc-950 px-2 py-1 text-xs text-white shadow" style={{ left: `${((M.left + slot * (hover ?? 0) + slot / 2) / W) * 100}%`, transform: "translateX(-50%)" }}>
            Week of {h.label} · {fmt(h.value, unit)}
          </div>
        ) : null}
      </div>
      {note ? <p className="text-xs text-zinc-600">{note}</p> : null}
      <details className="text-xs text-zinc-700 print:hidden">
        <summary className="cursor-pointer">Show as table</summary>
        <table className="mt-1"><tbody>{bars.map((b, i) => <tr key={i}><td className="pr-4">Week of {b.label}</td><td>{fmt(b.value, unit)}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}
