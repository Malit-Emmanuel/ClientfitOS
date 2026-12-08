import Link from "next/link";
import type { ReactNode } from "react";
import { requireCoach } from "@/lib/auth";
import { FuegoFlame, ProductName } from "@/components/Brand";
import { NavMenu, type NavItem } from "@/components/NavMenu";
import { ThemeToggle } from "@/components/ThemeToggle";

export const dynamic = "force-dynamic";

export default async function CoachLayout({ children }: { children: ReactNode }) {
  const coach = await requireCoach();
  const items: NavItem[] = [
    { href: "/coach", label: "Home", hint: "Today and what needs attention", icon: "home" },
    { href: "/coach/clients", label: "Clients", hint: "Records, programmes, progress", icon: "clients" },
    { href: "/coach/calendar", label: "Calendar", hint: "Sessions this week", icon: "calendar" },
    { href: "/coach/exercises", label: "Exercises", hint: "Library by body part", icon: "exercises" },
    ...(coach.role === "owner"
      ? ([
          { href: "/coach/settings/evidence", label: "Evidence & AI", hint: "Approve sources, run the golden test", icon: "evidence" },
          { href: "/coach/settings/questionnaires", label: "PAR-Q+ forms", hint: "Digital screening wording", icon: "forms" },
        ] satisfies NavItem[])
      : []),
  ];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="theme-fixed border-b-4 border-orange-600 bg-zinc-950 text-white print:hidden">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/coach" className="flex shrink-0 items-center gap-2"><FuegoFlame size={30} /><ProductName dark /></Link>
          <div className="flex items-center gap-2">
            <ThemeToggle className="border-zinc-700 text-white hover:border-orange-500 hover:text-orange-400" />
            <NavMenu items={items} userLabel={coach.displayName ?? coach.email ?? ""} />
          </div>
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
