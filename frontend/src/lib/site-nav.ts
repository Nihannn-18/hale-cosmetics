// The header's links, in the design's order. Only pages that exist are listed. (Account and Cart are the two icons next to
// the links.)
export const siteNav = [
  { label: "Shop", href: "/shop" },
  { label: "Treatments", href: "/treatments" },
  { label: "Consultation", href: "/consultation" },
  { label: "Track order", href: "/track" },
] as const;

// A link is active on its own page and on every page below it (/shop keeps Shop underlined on /shop/4).
export function isNavActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
