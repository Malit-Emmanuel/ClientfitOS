import type { ReactNode } from "react";
import { requireCoach } from "@/lib/auth";
import { SideNav, type NavItem } from "@/components/NavMenu";
import { Copyright } from "@/components/Brand";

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
          { href: "/coach/settings/activity", label: "Activity log", hint: "Who changed what, and when", icon: "activity" },
        ] satisfies NavItem[])
      : []),
    { href: "/coach/settings/app-health", label: coach.role === "owner" ? "App health" : "Report a problem", hint: "Errors, slow pages and feedback", icon: "health" },
  ];
  return (
    <div className="flex min-h-screen flex-col">
      <SideNav items={items} userLabel={coach.displayName ?? coach.email ?? ""} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      <footer className="border-t border-zinc-200 px-4 py-4 text-center text-xs text-zinc-600 print:hidden">
        {coach.displayName ?? coach.email} · {coach.organisationName} · Development environment: synthetic data only
        <br />
        <Copyright />
      </footer>
    </div>
  );
}
