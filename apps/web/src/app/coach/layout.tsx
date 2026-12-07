import Link from "next/link";
import type { ReactNode } from "react";
import { requireCoach } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function CoachLayout({ children }: { children: ReactNode }) {
  const coach = await requireCoach();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-zinc-200 bg-white print:hidden">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/coach" className="text-sm font-bold uppercase tracking-widest text-emerald-700">ClientFit OS</Link>
          <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-sm">
            <Link href="/coach" className="font-medium text-zinc-800 hover:text-emerald-800">Home</Link>
            <Link href="/coach/clients" className="font-medium text-zinc-800 hover:text-emerald-800">Clients</Link>
            <Link href="/coach/calendar" className="font-medium text-zinc-800 hover:text-emerald-800">Calendar</Link>
            <Link href="/coach/exercises" className="font-medium text-zinc-800 hover:text-emerald-800">Exercises</Link>
            {coach.role === "owner" ? <Link href="/coach/settings/questionnaires" className="font-medium text-zinc-800 hover:text-emerald-800">Settings</Link> : null}
            <form action="/auth/signout" method="post">
              <button type="submit" className="font-medium text-zinc-600 underline">Sign out</button>
            </form>
          </nav>
        </div>
      </header>
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <p className="mb-4 text-xs text-zinc-600 print:hidden">
          {coach.displayName ?? coach.email} · {coach.organisationName} · Development environment: synthetic data only
        </p>
        {children}
      </div>
    </div>
  );
}
