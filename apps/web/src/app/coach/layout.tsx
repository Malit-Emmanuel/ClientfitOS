import Link from "next/link";
import type { ReactNode } from "react";
import { requireCoach } from "@/lib/auth";
import { FuegoFlame, ProductName } from "@/components/Brand";

export const dynamic = "force-dynamic";

export default async function CoachLayout({ children }: { children: ReactNode }) {
  const coach = await requireCoach();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b-4 border-orange-600 bg-zinc-950 text-white print:hidden">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/coach" className="flex shrink-0 items-center gap-2"><FuegoFlame size={30} /><ProductName dark /></Link>
          <nav className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 text-sm">
            <Link href="/coach" className="font-medium text-zinc-100 hover:text-orange-400">Home</Link>
            <Link href="/coach/clients" className="font-medium text-zinc-100 hover:text-orange-400">Clients</Link>
            <Link href="/coach/calendar" className="font-medium text-zinc-100 hover:text-orange-400">Calendar</Link>
            <Link href="/coach/exercises" className="font-medium text-zinc-100 hover:text-orange-400">Exercises</Link>
            {coach.role === "owner" ? <Link href="/coach/settings/questionnaires" className="font-medium text-zinc-100 hover:text-orange-400">Settings</Link> : null}
            <form action="/auth/signout" method="post">
              <button type="submit" className="font-medium text-zinc-300 underline hover:text-orange-400">Sign out</button>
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
      <footer className="border-t border-zinc-200 py-4 text-center text-xs text-zinc-600 print:hidden">
        ClientFit OS · a FUEGO Group of Companies product
      </footer>
    </div>
  );
}
