"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { adminNav, adminSubtitle, adminTitle, countLabel, isAdminNavActive, menuCounts, type MenuCount } from "@/lib/admin-nav";
import type { Summary } from "@/lib/overview";
import { useMenuSummary } from "@/lib/use-menu-summary";

// The icons of the side menu (Admin-v2-Core): 17 px outlines, one for each page, in the menu's own order.
const ICONS: Record<(typeof adminNav)[number]["href"], ReactNode> = {
  "/admin": <path d="M4.5 11 12 5l7.5 6v8h-15z" />,
  "/admin/appointments": (
    <>
      <path d="M5.5 7.5h13v12h-13z" />
      <path d="M5.5 11h13" />
      <path d="M9 5.5V8" />
      <path d="M15 5.5V8" />
    </>
  ),
  "/admin/calendar": (
    <>
      <path d="M4.5 6.5h15v13h-15z" />
      <path d="M4.5 10.5h15" />
      <path d="M9.5 14h2v2h-2z" />
    </>
  ),
  "/admin/orders": (
    <>
      <path d="M5 8h14l-1 11H6z" />
      <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
    </>
  ),
  "/admin/products": (
    <>
      <path d="M5 8.5 12 5l7 3.5v7L12 19l-7-3.5z" />
      <path d="M5 8.5 12 12l7-3.5" />
      <path d="M12 12v7" />
    </>
  ),
  "/admin/services": (
    <>
      <path d="M12 5.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13Z" />
      <path d="M12 9v3.2l2.2 1.5" />
    </>
  ),
  "/admin/materials": (
    <>
      <path d="M7 5.5h10v13H7z" />
      <path d="M7 10h10" />
      <path d="M7 14.5h10" />
    </>
  ),
  "/admin/invoices": (
    <>
      <path d="M7 4.5h7l4 4v11H7z" />
      <path d="M13.5 4.5v4.5H18" />
      <path d="M9.5 14h5" />
    </>
  ),
  "/admin/customers": (
    <>
      <path d="M12 5a3.2 3.2 0 1 1 0 6.4A3.2 3.2 0 0 1 12 5Z" />
      <path d="M5.5 19.5a6.5 6.5 0 0 1 13 0" />
    </>
  ),
};

// The row height and the gap between rows, which put the lens at index * 44 px.
const ROW = 42;
const GAP = 2;

// The dashboard's side menu (Admin-v2-Core). Dark, with a pane of glass, the lens, that glides behind the page you are on (420 ms, and not
// at all for reduced motion). Below 900 px of the page the menu is a row, where items of different widths cannot be reached by one pane
// sliding, so the same glass settles on the active item itself. A page that is not in the menu (the dashboard's 404) has no lens.
// A count beside a menu item: a small pill on the dark, amber for what waits on the owner and clay for stock, only when there is something
// to count. The count is read to a screen reader as a description of the link, so the link's own name stays the page's name: the words are
// `hidden` (a description may point at hidden words; a name built from the link's content leaves them out), where `sr-only` text would be read twice.
const BADGE: Record<MenuCount["tone"], string> = { amber: "bg-amber-tint text-amber", clay: "bg-clay-tint text-clay" };

export function AdminNav({ summary: initial = null }: { summary?: Summary | null }) {
  const pathname = usePathname();
  const summary = useMenuSummary(initial);
  const counts = summary ? menuCounts(summary) : [];
  const active = adminNav.findIndex((item) => isAdminNavActive(pathname, item.href));

  return (
    <nav aria-label="Dashboard" className="relative flex flex-col gap-0.5 @max-[900px]/page:flex-row @max-[900px]/page:overflow-x-auto">
      <div
        aria-hidden="true"
        data-lens=""
        className={`glass-lens absolute inset-x-0 top-0 h-[42px] rounded-card transition-[transform,opacity] duration-[420ms] ease-hale motion-reduce:transition-none @max-[900px]/page:hidden ${
          active < 0 ? "opacity-0" : "opacity-100"
        }`}
        style={{ transform: `translateY(${Math.max(active, 0) * (ROW + GAP)}px)` }}
      />
      {adminNav.map((item) => {
        const on = isAdminNavActive(pathname, item.href);
        const badge = counts.find((entry) => entry.href === item.href && entry.count > 0);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={on ? "page" : undefined}
            aria-describedby={badge ? `menu-count-${item.label}` : undefined}
            className={`relative z-10 flex h-[42px] w-full items-center gap-[11px] rounded-card px-3 text-[15px] transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring hover:text-paper @max-[900px]/page:h-[38px] @max-[900px]/page:w-auto @max-[900px]/page:flex-none @max-[900px]/page:whitespace-nowrap @max-[900px]/page:aria-[current=page]:glass-lens pointer-coarse:min-h-11 ${
              on
                ? "font-semibold text-paper @min-[900px]/page:before:absolute @min-[900px]/page:before:left-0 @min-[900px]/page:before:top-[11px] @min-[900px]/page:before:h-5 @min-[900px]/page:before:w-[3px] @min-[900px]/page:before:rounded-pill @min-[900px]/page:before:bg-fern-2"
                : "font-medium text-paper/68"
            }`}
          >
            <span aria-hidden="true" className={`inline-flex size-[18px] flex-none items-center justify-center ${on ? "text-fern-2 opacity-100" : "opacity-72"}`}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                {ICONS[item.href]}
              </svg>
            </span>
            {item.label}
            {badge ? (
              <>
                <span aria-hidden="true" className={`ml-auto inline-flex h-5 min-w-5 flex-none items-center justify-center rounded-pill px-1.5 text-[12px] font-semibold tabular-nums @max-[900px]/page:ml-1 ${BADGE[badge.tone]}`}>
                  {countLabel(badge.count)}
                </span>
                <span id={`menu-count-${item.label}`} hidden>
                  {badge.count} {badge.word}
                </span>
              </>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

// The page title in the top bar, taken from the menu, with the grey line under it. It is the page's one h1 (the heading a screen reader
// jumps to first); the headings the pages write themselves are h2.
export function AdminTitle({ today }: { today: string }) {
  const pathname = usePathname();
  const sub = adminSubtitle(pathname, today);

  return (
    <>
      <h1 className="text-[18px] font-semibold leading-6 tracking-[-0.01em]">{adminTitle(pathname)}</h1>
      {sub ? <p className="text-[13px] text-ink-3 @max-[560px]/page:hidden">{sub}</p> : null}
    </>
  );
}
