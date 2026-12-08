"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { FuegoFlame, ProductName } from "./Brand";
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
 * Left-side menu. On wide screens it is a slim black sidebar that is always there;
 * on a phone the top bar has a menu button that slides the same menu in from the left.
 */
export function SideNav({ items, userLabel }: { items: NavItem[]; userLabel: string }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const isActive = (href: string) => (href === "/coach" ? pathname === "/coach" : pathname.startsWith(href));

  const menu = (
    <div className="flex h-full flex-col">
      <Link href="/coach" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 pb-5 pt-5">
        <FuegoFlame size={28} />
        <ProductName dark />
      </Link>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3">
        <ul className="flex flex-col gap-1">
          {items.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`group flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold ${active ? "bg-zinc-900 text-white" : "text-zinc-300 hover:bg-zinc-900 hover:text-white"}`}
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
      <div className="flex flex-col gap-3 border-t border-zinc-800 px-4 py-4">
        <span className="truncate text-xs text-zinc-400">{userLabel}</span>
        <div className="flex items-center gap-2">
          <ThemeToggle className="h-9 w-9 border-zinc-700 text-white hover:border-orange-500 hover:text-orange-400" />
          <form action="/auth/signout" method="post" className="flex-1">
            <button type="submit" className="h-9 w-full rounded-full border border-zinc-700 text-sm font-semibold text-white hover:border-orange-500">
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Wide screens: fixed slim sidebar */}
      <aside className="theme-fixed fixed inset-y-0 left-0 z-40 hidden w-56 border-r-4 border-orange-600 bg-zinc-950 text-white lg:block print:hidden">
        {menu}
      </aside>

      {/* Phones and tablets: top bar with the menu button on the left */}
      <header className="theme-fixed sticky top-0 z-40 flex items-center gap-3 border-b-4 border-orange-600 bg-zinc-950 px-3 py-2 text-white lg:hidden print:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700 hover:border-orange-500"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path {...stroke} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <Link href="/coach" className="flex items-center gap-2"><FuegoFlame size={26} /><ProductName dark /></Link>
      </header>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden print:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-black/60" />
          <div className="theme-fixed absolute inset-y-0 left-0 w-64 max-w-[80vw] border-r-4 border-orange-600 bg-zinc-950 text-white shadow-2xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="absolute right-3 top-4 flex h-9 w-9 items-center justify-center rounded-lg bg-orange-600 text-zinc-950"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path {...stroke} d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
            {menu}
          </div>
        </div>
      ) : null}
    </>
  );
}
