import type { ReactNode } from "react";

export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center gap-6 px-5 py-12">
      <div>
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-700">ClientFit OS</p>
        <h1 className="mt-2 text-2xl font-bold text-zinc-900">{title}</h1>
        {subtitle ? <p className="mt-2 text-sm leading-relaxed text-zinc-600">{subtitle}</p> : null}
      </div>
      {children}
    </main>
  );
}

export const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-3 text-base text-zinc-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20";
export const buttonClass =
  "w-full rounded-lg bg-emerald-700 px-4 py-3 text-base font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60";
export const labelClass = "mb-1 block text-sm font-medium text-zinc-800";
