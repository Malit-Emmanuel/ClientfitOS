"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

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
  forms: (
    <g {...stroke}>
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M9 3.5V2.5h6v1M8.5 9.5h7M8.5 13h7M8.5 16.5h4" />
    </g>
  ),
} satisfies Record<string, ReactNode>;

function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

/**
 * Top-bar menu: one button opens a panel of tiles (icon + name + what it's for).
 * Closes on Escape, on a click outside, and after navigating.
 */
export function NavMenu({ items, userLabel }: { items: NavItem[]; userLabel: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const panelId = useId();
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
    <div ref={wrapRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((o) => !o)}
        className={`theme-fixed flex h-11 w-11 items-center justify-center rounded-xl border focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-500 ${open ? "border-orange-600 bg-orange-600 text-zinc-950" : "border-zinc-700 text-white hover:border-orange-500 hover:text-orange-400"}`}
      >
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          {open ? (
            <path {...stroke} d="M6 6l12 12M18 6 6 18" />
          ) : (
            <path {...stroke} d="M4 6h16M4 10.7h16M4 15.3h16M4 20h16" />
          )}
        </svg>
      </button>

      {open ? (
        <div
          id={panelId}
          className="theme-fixed absolute right-0 z-50 mt-3 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950 p-4 text-white shadow-2xl"
        >
          <p aria-hidden="true" className="display pointer-events-none absolute -right-6 bottom-16 select-none text-[9rem] text-zinc-900 [writing-mode:vertical-rl]">
            Fuego
          </p>
          <p className="display relative text-5xl">Where <span className="text-orange-500">to?</span></p>
          <nav aria-label="Main" className="relative mt-4">
            <ul className="flex flex-col gap-2">
              {items.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-2xl border p-2.5 ${active ? "border-orange-600" : "border-zinc-800 hover:border-zinc-600"}`}
                    >
                      <span
                        className={`theme-fixed flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${active ? "bg-orange-600 text-zinc-950" : "bg-zinc-900 text-orange-500"}`}
                      >
                        <Icon name={item.icon} />
                      </span>
                      <span className="flex flex-col">
                        <span className="display text-xl tracking-wide">{item.label}</span>
                        <span className="text-xs text-zinc-400">{item.hint}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
            <span className="truncate text-xs text-zinc-400">{userLabel}</span>
            <form action="/auth/signout" method="post">
              <button type="submit" className="theme-fixed rounded-full border border-zinc-700 px-4 py-2 text-sm font-semibold text-white hover:border-orange-500">
                Sign out
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
