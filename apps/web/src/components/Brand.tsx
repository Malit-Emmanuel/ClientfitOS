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

export function ProductName({ dark = false, size = "sm" }: { dark?: boolean; size?: "xs" | "sm" }) {
  return (
    <span className={`whitespace-nowrap font-bold uppercase tracking-widest ${size === "xs" ? "text-[11px]" : "text-sm"} ${dark ? "theme-fixed text-white" : "text-zinc-950"}`}>
      ClientFit <span className="text-orange-500">OS</span>
    </span>
  );
}

/** App logo: the FUEGO flame with the app name underneath. */
export function AppLogo({ dark = false, flame = 30 }: { dark?: boolean; flame?: number }) {
  return (
    <span className="flex flex-col items-center gap-0.5 leading-none">
      <FuegoFlame size={flame} />
      <ProductName dark={dark} size="xs" />
    </span>
  );
}

/** Copyright line: the "by FUEGO Group" credit lives here rather than in the logo. */
export function Copyright() {
  return <>© {new Date().getFullYear()} ClientFit OS · by FUEGO Group of Companies</>;
}
