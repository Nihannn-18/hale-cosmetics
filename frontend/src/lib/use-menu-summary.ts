"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { getJson } from "@/lib/browser-api";
import type { Summary } from "@/lib/overview";

// How often the menu's counts are asked for again while the owner leaves a page open.
export const MENU_REFRESH_MS = 60_000;

// The counts beside the dashboard's menu (decided with the developer on 2026-11-23). The layout that holds the menu is not drawn again when the
// owner moves from page to page, so the counts it was given would go stale after every Confirm. They start as what the server read, and are
// asked for again whenever the owner moves to another page, every minute, and when the tab comes back into view. An answer that fails
// changes nothing: the last counts stay.
export function useMenuSummary(initial: Summary | null): Summary | null {
  const pathname = usePathname();
  const [summary, setSummary] = useState<Summary | null>(initial);

  useEffect(() => {
    let live = true;
    const refresh = async () => {
      const result = await getJson<Summary>("/admin/summary");
      if (live && result.ok) setSummary(result.data);
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), MENU_REFRESH_MS);
    const comeBack = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", comeBack);
    return () => {
      live = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", comeBack);
    };
  }, [pathname]);

  return summary;
}
