import type { ReactNode } from "react";
import { FuegoLogo } from "./Brand";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-5 py-12">
      <div>
        <FuegoLogo width={180} priority />
        <p className="mt-4 text-sm font-bold uppercase tracking-widest text-zinc-950">ClientFit <span className="text-orange-700">OS</span></p>
        <h1 className="mt-1 text-2xl font-bold text-zinc-900">{title}</h1>
        {subtitle ? <p className="mt-2 text-sm leading-relaxed text-zinc-600">{subtitle}</p> : null}
      </div>
      {children}
    </main>
  );
}

export const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-3 text-base text-zinc-900 outline-none focus:border-orange-600 focus:ring-2 focus:ring-orange-600/20";
export const buttonClass =
  "w-full rounded-lg bg-orange-700 px-4 py-3 text-base font-semibold text-white hover:bg-orange-800 disabled:cursor-not-allowed disabled:opacity-60";
export const labelClass = "mb-1 block text-sm font-medium text-zinc-800";
