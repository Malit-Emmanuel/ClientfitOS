import Image from "next/image";

/** FUEGO Group of Companies brand marks for ClientFit OS. */
export function FuegoLogo({ width = 220, priority = false }: { width?: number; priority?: boolean }) {
  return (
    <Image src="/fuego-logo.png" alt="FUEGO Group of Companies" width={width} height={Math.round((width * 492) / 720)} priority={priority} className="h-auto" />
  );
}

export function FuegoFlame({ size = 28 }: { size?: number }) {
  return <Image src="/fuego-flame.png" alt="" aria-hidden width={Math.round((size * 105) / 128)} height={size} priority />;
}

export function ProductName({ dark = false }: { dark?: boolean }) {
  return (
    <span className="flex flex-col leading-tight">
      <span className={`text-sm font-bold uppercase tracking-widest ${dark ? "theme-fixed text-white" : "text-zinc-950"}`}>
        ClientFit <span className="text-orange-500">OS</span>
      </span>
      <span className={`text-[10px] font-semibold uppercase tracking-[0.18em] ${dark ? "text-zinc-300" : "text-zinc-600"}`}>by FUEGO Group</span>
    </span>
  );
}
