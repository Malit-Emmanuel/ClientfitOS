import Image from "next/image";
import athlete from "../../public/photos/athlete-cutout.webp";

/**
 * Sign-in poster: the cut-out athlete woven into the "Move with purpose" headline.
 * Everything is placed in container units (cqw) so the layers stay locked together at any width.
 * Layer order, back to front: glow, "MOVE", back half of the ring, athlete, front half of the ring,
 * "PURPOSE" (which hides where the cut-out fades), then the small stat chips.
 * Brand photo only: these screens never show client records.
 */
export function HeroPoster() {
  return (
    <div className="relative w-full max-w-[40rem] [container-type:inline-size]">
      <h2 className="sr-only">Move with purpose</h2>
      <div aria-hidden className="relative aspect-[100/94] w-full select-none">
        {/* Warm spotlight behind the athlete */}
        <div className="absolute left-[30cqw] top-[10cqw] h-[70cqw] w-[70cqw] rounded-full bg-[radial-gradient(closest-side,rgb(234_88_12/0.28),rgb(234_88_12/0.08)_60%,transparent)]" />

        {/* MOVE: behind his head */}
        <p className="display split-text absolute left-0 top-0 text-[36cqw] leading-[0.82] [--split:38%]">Move</p>

        {/* WITH: outlined, tucked under MOVE */}
        <p className="display absolute left-[1cqw] top-[31cqw] text-[13cqw] leading-none text-transparent [-webkit-text-stroke:0.35cqw_#ea580c]">
          With
        </p>

        <Ring part="back" />

        <Image
          src={athlete}
          alt=""
          preload
          placeholder="empty"
          sizes="(max-width: 640px) 80vw, 500px"
          className="absolute right-[-2cqw] top-[12cqw] h-auto w-[82cqw] drop-shadow-[0_2cqw_3cqw_rgb(0_0_0/0.25)]"
        />

        <Ring part="front" />

        {/* PURPOSE: in front of him */}
        <p className="display split-text absolute bottom-0 left-0 text-[27.5cqw] leading-[0.82] [--split:44%]">Purpose</p>

        {/* Stat chips, like a training screen */}
        <Chip className="right-[1cqw] top-[2cqw]" label="Reps" value="12" />
        <Chip className="left-[1cqw] top-[52cqw]" label="Tempo" value="3·1·1" />
      </div>
    </div>
  );
}

/** One orange orbit around his torso, drawn twice: the back half behind him, the front half over his arms. */
function Ring({ part }: { part: "back" | "front" }) {
  const id = `ring-${part}`;
  return (
    <svg viewBox="0 0 100 94" className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
      {part === "front" ? (
        <defs>
          <clipPath id={id}>
            <rect x="0" y="60" width="100" height="34" />
          </clipPath>
        </defs>
      ) : null}
      <ellipse
        cx="60"
        cy="60"
        rx="37"
        ry="9"
        transform="rotate(-14 60 60)"
        stroke="#ea580c"
        strokeWidth="1.6"
        strokeLinecap="round"
        clipPath={part === "front" ? `url(#${id})` : undefined}
      />
    </svg>
  );
}

function Chip({ className, label, value }: { className: string; label: string; value: string }) {
  return (
    <div className={`theme-fixed absolute flex items-baseline gap-[1.2cqw] rounded-full border border-orange-600/60 bg-zinc-950/85 px-[3cqw] py-[1.4cqw] text-white shadow-lg backdrop-blur ${className}`}>
      <span className="text-[2.4cqw] font-bold uppercase tracking-[0.14em] text-orange-400">{label}</span>
      <span className="display text-[4.6cqw] leading-none">{value}</span>
    </div>
  );
}
