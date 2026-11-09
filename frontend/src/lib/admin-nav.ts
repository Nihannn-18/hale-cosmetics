// The dashboard's menu. Only pages that exist are listed: Products and Services join with their pages (pull
// request 7), and appointments, orders, raw materials, invoices and customers with their phases.
export const adminNav = [{ label: "Overview", href: "/admin" }] as const;

// The Overview is /admin itself, so it must not count as "active" on every page below it. Any other item is
// active on its own page and on the pages below it.
export function isAdminNavActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

// The page title in the dashboard's top bar.
export function adminTitle(pathname: string): string {
  return adminNav.find((item) => isAdminNavActive(pathname, item.href))?.label ?? "Overview";
}

// "Sunday 8 November 2026", in Colombo time wherever the server runs.
export function formatToday(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Colombo",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")} ${part("year")}`;
}
