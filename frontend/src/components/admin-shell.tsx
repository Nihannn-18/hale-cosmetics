import Image from "next/image";
import type { ReactNode } from "react";

import { AdminNav, AdminTitle } from "@/components/admin-nav";
import { AdminSearchForm } from "@/components/admin-search-form";
import Link from "next/link";
import type { Summary } from "@/lib/overview";
import { LogoutButton } from "@/components/auth-forms";

// The owner dashboard's frame (Admin-v2-Core): a dark side menu with the logo, the pages and Sign out; a white top bar with the page's
// title and who is signed in; and the page on a near-white ground, denser than the shop's (28 px of padding, 20 below 900 px of the page
// and 14 below 560). It reflows on its own container, as the boards do: below 900 px the menu is a strip above the page, with Sign out at
// its right end. The menu stays in view beside a long page. The column beside the menu is a page container of its own (the same name, so
// the nearest one wins): from 900 to 1148 px of screen the menu takes 248 px and the page has less than 900 left, so the tables and columns
// inside it measure the column they sit in, not the screen, and stack when the column is narrow. The board's "N waiting" chip in the top
// bar is not drawn: this frame is a layout, which Next does not run again when the owner moves between pages, so the number would go stale
// after every Confirm; the Overview's first tile carries it. The board's [OWNER NAME] is the email the owner signed in with: the owner has
// no name on record.
export function AdminShell({ today, owner, summary = null, children }: { today: string; owner: string; summary?: Summary | null; children: ReactNode }) {
  return (
    <div className="@container/page min-h-dvh bg-paper-2 font-ui text-ink">
      <div className="grid min-h-dvh grid-cols-[248px_minmax(0,1fr)] @max-[900px]/page:grid-cols-1 @max-[900px]/page:grid-rows-[auto_minmax(0,1fr)]">
        <aside className="relative bg-menu px-3.5 py-[22px] @min-[900px]/page:sticky @min-[900px]/page:top-0 @min-[900px]/page:h-dvh @min-[900px]/page:overflow-y-auto @max-[900px]/page:px-3 @max-[900px]/page:py-2.5">
          <div className="px-3 pb-5 pt-1.5">
            <Image src="/logo-white.png" alt="Hale Cosmetics" width={368} height={138} className="h-[22px] w-auto" />
          </div>
          <AdminNav summary={summary} />
          <div className="mt-[18px] border-t border-paper/12 pt-3.5 @max-[900px]/page:absolute @max-[900px]/page:z-20 @max-[900px]/page:right-3 @max-[900px]/page:top-2.5 @max-[900px]/page:mt-0 @max-[900px]/page:border-0 @max-[900px]/page:pt-0">
            <LogoutButton
              redirectTo="/admin/login"
              className="flex h-[42px] w-full items-center gap-[11px] rounded-card px-3 text-[15px] font-medium text-paper/64 transition-colors duration-(--t-state) ease-linear hover:text-paper focus-visible:focus-ring pointer-coarse:min-h-11 @max-[900px]/page:h-[38px] @max-[900px]/page:w-auto @max-[900px]/page:bg-menu @max-[900px]/page:px-2.5"
            >
              <span aria-hidden="true" className="inline-flex size-[18px] flex-none items-center justify-center opacity-70">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 19.5H6.5v-15H14" />
                  <path d="M11 12h8.5" />
                  <path d="m16.5 8.5 3.5 3.5-3.5 3.5" />
                </svg>
              </span>
              Sign out
            </LogoutButton>
          </div>
        </aside>

        <div className="@container/page min-w-0">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-line-1 bg-paper px-7 @max-[900px]/page:px-5 @max-[560px]/page:h-auto @max-[560px]/page:min-h-[54px] @max-[560px]/page:px-3.5 @max-[560px]/page:py-[9px]">
            <div className="min-w-0 flex-1">
              <AdminTitle today={today} />
            </div>
            <div className="hidden w-[300px] flex-none @min-[900px]/page:block">
              <AdminSearchForm action="/admin/search" q={undefined} placeholder="Search orders, invoices, customers" label="Search the dashboard" />
            </div>
            <Link
              href="/admin/search"
              aria-label="Search the dashboard"
              className="press inline-flex size-9 flex-none items-center justify-center rounded-pill border border-line-2 text-ink-2 hover:border-ink focus-visible:focus-ring pointer-coarse:size-11 @min-[900px]/page:hidden"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <path d="M11 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12Z" />
                <path d="M15.4 15.4 20 20" />
              </svg>
            </Link>
            <span className="flex-none text-[14px] text-ink-3 @max-[1100px]/page:hidden">{owner}</span>
          </header>
          <main className="p-7 @max-[900px]/page:p-5 @max-[560px]/page:p-3.5">{children}</main>
        </div>
      </div>
    </div>
  );
}
