"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { adminNav, adminTitle, isAdminNavActive } from "@/lib/admin-nav";

// The dashboard's side menu. The active page gets the sand background and a gold dot, as in the design.
export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="flex gap-0.5 overflow-x-auto md:flex-col md:overflow-visible">
      {adminNav.map((item) => {
        const active = isAdminNavActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 flex-none items-center gap-[11px] rounded-md px-[10px] text-[13px] md:min-h-10 transition-colors duration-(--motion-micro) ease-hale ${
              active ? "bg-sand-250 text-espresso-900" : "text-espresso-900/72 hover:bg-sand-250/60"
            }`}
          >
            <span aria-hidden="true" className={`size-[5px] flex-none rounded-full ${active ? "bg-champagne-500" : "bg-espresso-900/20"}`} />
            <span className="truncate whitespace-nowrap">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

// The page title in the top bar, taken from the menu. It is the page's one h1 (the heading a screen reader jumps to first); the
// headings the pages write themselves are h2.
export function AdminTitle() {
  return <h1 className="mt-[3px] font-display text-[24px] font-normal">{adminTitle(usePathname())}</h1>;
}
