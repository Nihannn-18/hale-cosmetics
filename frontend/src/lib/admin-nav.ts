import type { Summary } from "@/lib/overview";

// The dashboard's menu, in the design's order.
export const adminNav = [
  { label: "Overview", href: "/admin" },
  { label: "Appointments", href: "/admin/appointments" },
  { label: "Calendar", href: "/admin/calendar" },
  { label: "Orders", href: "/admin/orders" },
  { label: "Products", href: "/admin/products" },
  { label: "Services", href: "/admin/services" },
  { label: "Raw materials", href: "/admin/materials" },
  { label: "Invoices", href: "/admin/invoices" },
  { label: "Customers", href: "/admin/customers" },
] as const;

// The Overview is /admin itself, so it must not count as "active" on every page below it. Any other item is
// active on its own page and on the pages below it.
export function isAdminNavActive(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

// The count beside a menu item (decided with the developer on 2026-11-23): what is waiting on that page, from the API's summary. Only four pages
// have one: the requests waiting for an answer, the orders waiting to be confirmed, the unpaid invoices and the raw materials running low.
// `word` finishes the sentence a screen reader hears ("2 waiting"); `tone` is amber for what waits on the owner and clay for stock.
export type MenuCount = { href: string; count: number; word: string; tone: "amber" | "clay" };

export function menuCounts(summary: Summary): MenuCount[] {
  return [
    { href: "/admin/appointments", count: summary.appointmentsAwaitingConfirmation, word: "waiting for you", tone: "amber" },
    { href: "/admin/orders", count: summary.ordersAwaitingConfirmation, word: "to confirm", tone: "amber" },
    { href: "/admin/materials", count: summary.lowStockMaterials, word: "running low", tone: "clay" },
    { href: "/admin/invoices", count: summary.unpaidInvoices.count, word: "unpaid", tone: "amber" },
  ];
}

// How a count is drawn in the small pill: as it is up to 99, and "99+" above, so a long number never widens the menu.
export function countLabel(count: number): string {
  return count > 99 ? "99+" : String(count);
}

// The page title in the dashboard's top bar.
export function adminTitle(pathname: string): string {
  if (pathname === "/admin/search") return "Search";
  if (pathname === "/admin/appointments") return "Appointments";
  if (pathname.startsWith("/admin/appointments/")) return "Appointment";
  if (pathname === "/admin/calendar") return "Calendar";
  if (pathname === "/admin/orders") return "Orders";
  if (pathname.startsWith("/admin/orders/")) return "Order";
  if (pathname === "/admin/products") return "Products";
  if (pathname === "/admin/products/new") return "A new product";
  if (pathname.startsWith("/admin/products/")) return "Product";
  if (pathname === "/admin/services") return "Services";
  if (pathname === "/admin/services/new") return "A new service";
  if (pathname.startsWith("/admin/services/")) return "Service";
  if (pathname === "/admin/materials") return "Raw materials";
  if (pathname === "/admin/invoices") return "Invoices";
  if (pathname.startsWith("/admin/invoices/")) return "Invoice detail";
  if (pathname === "/admin/customers") return "Customers";
  if (pathname.startsWith("/admin/customers/")) return "Customer";
  // A path that is none of the dashboard's pages is the dashboard's 404, and the board titles it "Not found".
  return pathname === "/admin" ? "Overview" : "Not found";
}

// The grey line under the title in the top bar. The Overview has today's date; the lists the board draws say what they hold; the
// rest have none yet (their boards come with their steps). The Invoices board's "212 raised, 5 unpaid" needs figures a layout is not
// sent, and an invoice's or a customer's own page is titled by a record the layout cannot see, so those have none.
export function adminSubtitle(pathname: string, today: string): string {
  if (pathname === "/admin") return today;
  if (pathname === "/admin/appointments") return "Requests, confirmations and what has already happened";
  if (pathname === "/admin/orders") return "Everything placed through the shop";
  if (pathname === "/admin/calendar") return "Confirmed appointments";
  if (pathname === "/admin/customers") return "Everyone who has ordered or asked for an appointment";
  if (pathname === "/admin/materials") return "What you buy to make what you sell";
  if (pathname === "/admin/products") return "What your shop sells";
  if (pathname === "/admin/services") return "Treatments and consultations you offer";
  if (pathname === "/admin/invoices") return "Raised from orders and appointments";
  return "";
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
