"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppLogo } from "./Brand";
import { ThemeToggle } from "./ThemeToggle";

export interface NavItem {
  href: string;
  label: string;
  hint: string;
  icon: keyof typeof ICONS;
}

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const ICONS = {
  home: <path {...stroke} d="M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5" />,
  clients: (
    <g {...stroke}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 19.5c.8-3.4 3.4-5.5 6.5-5.5s5.7 2.1 6.5 5.5" />
      <path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.3c1.8.8 3 2.6 3.5 5.2" />
    </g>
  ),
  calendar: (
    <g {...stroke}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 10h17M8 3v4M16 3v4M8 14h2M14 14h2M8 17.5h2" />
    </g>
  ),
  exercises: <path {...stroke} d="M3 9.5v5M6 7v10M18 7v10M21 9.5v5M6 12h12" />,
  evidence: (
    <g {...stroke}>
      <path d="M12 3 4.5 6v5.5c0 4.6 3.2 8 7.5 9.5 4.3-1.5 7.5-4.9 7.5-9.5V6L12 3Z" />
      <path d="m8.8 12 2.2 2.2 4.3-4.4" />
    </g>
  ),
  activity: (
    <g {...stroke}>
      <path d="M3 12h4l3-7 4 14 3-7h4" />
    </g>
  ),
  health: (
    <g {...stroke}>
      <path d="M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10Z" />
      <path d="M7.5 12h2.5l1.5-2.5 2 4 1.5-1.5h1.5" />
    </g>
  ),
  forms: (
    <g {...stroke}>
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M9 3.5V2.5h6v1M8.5 9.5h7M8.5 13h7M8.5 16.5h4" />
    </g>
  ),
} satisfies Record<string, ReactNode>;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

/**
 * Top bar: the menu button (lines) sits on the left. Clicking it drops down a compact
 * menu, which disappears once a page is picked, on a click outside, or on Escape.
 */
export function SideNav({ items, userLabel }: { items: NavItem[]; userLabel: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const isActive = (href: string) => (href === "/coach" ? pathname === "/coach" : pathname.startsWith(href));

  return (
    <header className="theme-fixed sticky top-0 z-40 border-b-4 border-orange-600 bg-zinc-950 text-white print:hidden">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
        <div ref={wrapRef} className="relative flex items-center gap-3">
          <button
            ref={buttonRef}
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="main-menu"
            className={`flex h-10 w-10 items-center justify-center rounded-xl border focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500 ${open ? "border-orange-600 bg-orange-600 text-zinc-950" : "border-zinc-700 hover:border-orange-500 hover:text-orange-400"}`}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              {open ? <path {...stroke} d="M6 6l12 12M18 6 6 18" /> : <path {...stroke} d="M4 6h16M4 12h16M4 18h16" />}
            </svg>
          </button>
          <Link href="/coach" aria-label="ClientFit OS home"><AppLogo dark flame={26} /></Link>

          {open ? (
            <div
              id="main-menu"
              className="absolute left-0 top-full z-50 mt-3 w-60 rounded-2xl border border-zinc-800 bg-zinc-950 p-2 text-white shadow-2xl"
            >
              <nav aria-label="Main">
                <ul className="flex flex-col gap-0.5">
                  {items.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={`group flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm font-semibold ${active ? "bg-zinc-900 text-white" : "text-zinc-300 hover:bg-zinc-900 hover:text-white"}`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? "bg-orange-600 text-zinc-950" : "bg-zinc-900 text-orange-500 group-hover:bg-zinc-800"}`}
                          >
                            <Icon name={item.icon} />
                          </span>
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
              <div className="mt-2 flex items-center justify-between gap-2 border-t border-zinc-800 px-2 pt-2">
                <span className="truncate text-xs text-zinc-400">{userLabel}</span>
                <form action="/auth/signout" method="post">
                  <button type="submit" className="rounded-full border border-zinc-700 px-3 py-1.5 text-xs font-semibold text-white hover:border-orange-500">
                    Sign out
                  </button>
                </form>
              </div>
            </div>
          ) : null}
        </div>
        <ThemeToggle className="h-10 w-10 border-zinc-700 text-white hover:border-orange-500 hover:text-orange-400" />
      </div>
    </header>
  );
}
