"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { adminNav, adminTitle, isAdminNavActive } from "@/lib/admin-nav";

// The dashboard's side menu. The active page gets the sand background and a gold dot, as in the design.
export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-0.5">
      {adminNav.map((item) => {
        const active = isAdminNavActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-10 items-center gap-[11px] rounded-md px-[10px] text-[13px] transition-colors duration-(--motion-micro) ease-hale ${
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

// The page title in the top bar, taken from the menu.
export function AdminTitle() {
  return <div className="mt-[3px] font-display text-[24px]">{adminTitle(usePathname())}</div>;
}
