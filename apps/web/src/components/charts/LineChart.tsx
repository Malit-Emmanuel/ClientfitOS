"use client";
import { useMemo, useState } from "react";
import { fmt, shortDate, ticks } from "./format";

export interface LinePoint {
  at: string; // ISO
  value: number;
}
export interface Projection {
  at: string; // ISO date at the horizon
  low: number;
  expected: number;
  high: number;
}

const W = 380;
const H = 200;
const M = { top: 16, right: 66, bottom: 28, left: 40 };
const SERIES = "#c2410c"; // brand orange-700, validated vs white
const BAND = "#fed7aa"; // orange-200

export function LineChart({ title, unit, points, projection }: { title: string; unit: string; points: LinePoint[]; projection?: Projection | null }) {
  const [hover, setHover] = useState<number | null>(null);
  const data = useMemo(() => points.map((p) => ({ t: new Date(p.at).getTime(), v: p.value, at: p.at })).sort((a, b) => a.t - b.t), [points]);
  const pt = projection ? new Date(projection.at).getTime() : null;
  const tMin = data[0]?.t ?? 0;
  const tMax = Math.max(data[data.length - 1]?.t ?? 1, pt ?? 0);
  const vals = [...data.map((d) => d.v), ...(projection ? [projection.low, projection.high] : [])];
  const yt = ticks(Math.min(...vals), Math.max(...vals));
  const yMin = yt[0];
  const yMax = yt[yt.length - 1];
  const x = (t: number) => M.left + ((t - tMin) / Math.max(1, tMax - tMin)) * (W - M.left - M.right);
  const y = (v: number) => M.top + (1 - (v - yMin) / Math.max(1e-9, yMax - yMin)) * (H - M.top - M.bottom);
  const path = data.map((d, i) => `${i ? "L" : "M"}${x(d.t).toFixed(1)},${y(d.v).toFixed(1)}`).join(" ");
  const last = data[data.length - 1];

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    data.forEach((d, i) => {
      if (Math.abs(x(d.t) - px) < Math.abs(x(data[best].t) - px)) best = i;
    });
    setHover(best);
  }

  const h = hover !== null ? data[hover] : null;
  return (
    <figure className="theme-fixed flex flex-col gap-2 rounded-2xl bg-white p-3">
      <figcaption className="text-sm font-semibold text-zinc-900">{title}</figcaption>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title}: ${data.length} readings, latest ${last ? fmt(last.v, unit) : "none"}`}>
          {yt.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={W - M.right} y1={y(v)} y2={y(v)} stroke="#e4e4e7" strokeWidth={1} />
              <text x={M.left - 6} y={y(v)} textAnchor="end" dominantBaseline="middle" fontSize={12} fill="#52525b">{fmt(v, unit === "s" ? "s" : "")}</text>
            </g>
          ))}
          {data.length ? (
            <>
              <text x={M.left} y={H - 8} fontSize={12} fill="#52525b">{shortDate(data[0].at)}</text>
              <text x={W - M.right} y={H - 8} fontSize={12} fill="#52525b" textAnchor="end">{shortDate(projection?.at ?? last.at)}</text>
            </>
          ) : null}
          {projection && last && pt ? (
            <g>
              <path d={`M${x(last.t)},${y(last.v)} L${x(pt)},${y(projection.high)} L${x(pt)},${y(projection.low)} Z`} fill={BAND} opacity={0.7} />
              <line x1={x(last.t)} y1={y(last.v)} x2={x(pt)} y2={y(projection.expected)} stroke={SERIES} strokeWidth={2} strokeDasharray="5 5" />
              <text x={x(pt) + 6} y={y(projection.expected)} fontSize={12} fill="#3f3f46" dominantBaseline="middle">≈{fmt(projection.expected, unit)}</text>
            </g>
          ) : null}
          <path d={path} fill="none" stroke={SERIES} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {data.map((d, i) => (
            <circle key={i} cx={x(d.t)} cy={y(d.v)} r={hover === i ? 6 : 4} fill={SERIES} stroke="#ffffff" strokeWidth={2} />
          ))}
          {last && !projection ? (
            <text x={x(last.t) + 8} y={y(last.v)} fontSize={12} fill="#18181b" dominantBaseline="middle">{fmt(last.v, unit)}</text>
          ) : null}
          {h ? <line x1={x(h.t)} x2={x(h.t)} y1={M.top} y2={H - M.bottom} stroke="#a1a1aa" strokeWidth={1} /> : null}
          <rect x={M.left} y={0} width={W - M.left - M.right} height={H} fill="transparent" onPointerMove={onMove} onPointerLeave={() => setHover(null)} />
        </svg>
        {h ? (
          <div className="theme-fixed pointer-events-none absolute top-0 rounded-md bg-zinc-950 px-2 py-1 text-xs text-white shadow" style={{ left: `${(x(h.t) / W) * 100}%`, transform: "translateX(-50%)" }}>
            {shortDate(h.at)} · {fmt(h.v, unit)}
          </div>
        ) : null}
      </div>
      <details className="text-xs text-zinc-700 print:hidden">
        <summary className="cursor-pointer">Show as table</summary>
        <table className="mt-1">
          <tbody>
            {data.map((d, i) => (
              <tr key={i}><td className="pr-4">{shortDate(d.at)}</td><td>{fmt(d.v, unit)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
