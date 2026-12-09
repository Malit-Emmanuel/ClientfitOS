import type { BodyPart } from "@/lib/exercise-groups";

/**
 * A simple front-and-back figure with the muscles each body part trains shown in orange.
 * Drawn for ClientFit OS (no third-party art). Left-side shapes are mirrored for the right side.
 */
type View = "front" | "back";
type Muscle = { parts: BodyPart[]; shape: React.ReactNode; centre?: boolean };

const ORANGE = "#ea580c";

const FRONT: Muscle[] = [
  { parts: ["shoulders"], shape: <ellipse cx="31.5" cy="41" rx="6.5" ry="6" /> },
  { parts: ["chest"], shape: <path d="M49.5 36.5 L37.5 37 Q33 41 35 49 Q42 55 49.5 52.5 Z" /> },
  { parts: ["core"], centre: true, shape: <rect x="43.5" y="55" width="13" height="28" rx="4" /> },
  { parts: ["core"], shape: <path d="M42.8 55 Q34.5 63 37.3 82.5 L42.8 82.5 Z" /> },
  { parts: ["arms"], shape: <ellipse cx="26" cy="54" rx="4" ry="9" transform="rotate(10 26 54)" /> },
  { parts: ["arms"], shape: <ellipse cx="21" cy="79" rx="3.6" ry="10" transform="rotate(8 21 79)" /> },
  { parts: ["legs"], shape: <ellipse cx="43.5" cy="121" rx="6.2" ry="18" transform="rotate(3 43.5 121)" /> },
  { parts: ["legs"], shape: <ellipse cx="43" cy="162" rx="3.6" ry="12" /> },
];

const BACK: Muscle[] = [
  { parts: ["back", "shoulders"], centre: true, shape: <path d="M50 26.5 L41 33.5 L50 51 L59 33.5 Z" /> },
  { parts: ["shoulders"], shape: <ellipse cx="31.5" cy="41" rx="6.5" ry="6" /> },
  { parts: ["back"], shape: <path d="M43.5 38 Q35 43 36.5 61 Q42 71 48 74 L48 52 Z" /> },
  { parts: ["back", "core"], shape: <rect x="45" y="61" width="4.4" height="23" rx="2" /> },
  { parts: ["arms"], shape: <ellipse cx="26" cy="53" rx="4" ry="9" transform="rotate(10 26 53)" /> },
  { parts: ["arms"], shape: <ellipse cx="21" cy="79" rx="3.6" ry="10" transform="rotate(8 21 79)" /> },
  { parts: ["legs"], shape: <ellipse cx="44" cy="93" rx="6.5" ry="7" /> },
  { parts: ["legs"], shape: <ellipse cx="43.5" cy="124" rx="6" ry="16" transform="rotate(3 43.5 124)" /> },
  { parts: ["legs"], shape: <ellipse cx="43" cy="160" rx="5" ry="12" /> },
];

/** The body outline: head, neck, torso, arms, hips, legs (left side; mirrored). */
function Silhouette() {
  return (
    <>
      <ellipse cx="50" cy="14.5" rx="8.5" ry="10.5" />
      <rect x="45" y="23" width="10" height="9" rx="2" />
      <path d="M50 31 Q38 31 32 34.5 Q26 38 29.5 47 Q33 62 37.5 86 L50 86 Z" />
      <ellipse cx="26" cy="54" rx="5.6" ry="13" transform="rotate(10 26 54)" />
      <ellipse cx="21" cy="79" rx="4.6" ry="12" transform="rotate(8 21 79)" />
      <circle cx="18.6" cy="93.5" r="3.6" />
      <path d="M37.5 84 L50 84 L50 102 L40 100 Q36 96 37.5 84 Z" />
      <ellipse cx="43.5" cy="122" rx="7.6" ry="22" transform="rotate(3 43.5 122)" />
      <ellipse cx="43" cy="162" rx="5.6" ry="16" />
      <ellipse cx="42" cy="180.5" rx="5" ry="3" />
    </>
  );
}

function Figure({ view, on, dim, x }: { view: View; on: (m: Muscle) => boolean; dim: boolean; x: number }) {
  const muscles = view === "front" ? FRONT : BACK;
  const both = (node: React.ReactNode, centre?: boolean) => (
    <>
      {node}
      {centre ? null : <g transform="translate(100 0) scale(-1 1)">{node}</g>}
    </>
  );
  return (
    <g transform={`translate(${x} 0)`}>
      <g className="fill-zinc-300">{both(<Silhouette />)}</g>
      {muscles.map((m, i) => (
        <g key={i} fill={on(m) ? ORANGE : undefined} className={on(m) ? undefined : "fill-zinc-400"} opacity={on(m) && dim ? 0.55 : 1} stroke="rgba(0,0,0,0.18)" strokeWidth="0.5">
          {both(m.shape, m.centre)}
        </g>
      ))}
      {view === "front" ? (
        <g stroke="rgba(0,0,0,0.25)" strokeWidth="0.5" fill="none">
          <path d="M50 56 V82 M44 62.5 H56 M44 69.5 H56 M44 76 H56" />
        </g>
      ) : null}
    </g>
  );
}

/** Which view shows a body part best when only one figure fits. */
export function bestView(part: BodyPart): View | "both" {
  if (part === "chest" || part === "core") return "front";
  if (part === "back") return "back";
  return "both";
}

export function BodyMap({ parts, view = "both", className = "h-24", label }: { parts: (BodyPart | string)[]; view?: View | "both"; className?: string; label?: string }) {
  const whole = parts.includes("full_body") || parts.includes("warm_up");
  const dim = !parts.some((p) => p !== "full_body" && p !== "warm_up") && parts.includes("warm_up");
  const on = (m: Muscle) => whole || m.parts.some((p) => parts.includes(p));
  const views: View[] = view === "both" ? ["front", "back"] : [view];
  const names = parts.join(", ");
  return (
    <svg viewBox={`0 0 ${views.length * 100} 188`} className={className} {...(label === "" ? { "aria-hidden": true } : { role: "img", "aria-label": label ?? (names ? `Body map: ${names}` : "Body map") })}>
      {views.map((v, i) => <Figure key={v} view={v} on={on} dim={dim} x={i * 100} />)}
    </svg>
  );
}
