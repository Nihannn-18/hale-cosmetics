// The header's links. Only pages that exist are listed: Consultation, Track order, Account and Cart
// join when their pages are built.
export const siteNav = [
  { label: "Shop", href: "/shop" },
  { label: "Treatments", href: "/treatments" },
] as const;

// A link is active on its own page and on every page below it (/shop keeps Shop underlined on /shop/4).
export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
