import { ordersHref } from "@/lib/admin-orders";
import { customersHref } from "@/lib/customers";
import { invoicesHref, parseInvoiceSearch } from "@/lib/invoices";

// The dashboard's search (decided with the developer on 2026-11-23): one box in the top bar that finds an order, an invoice or a customer by
// what the owner has in her hand: a reference number, a name, a phone number typed any way, an email. It asks the three lists she already has
// (the API's `q` on orders, invoices and customers) and shows the first few of each, with a way to the whole list. Appointments have no search
// of their own: a customer's page lists their bookings.

// How many of each kind the page shows before "See all".
export const SEARCH_SHOWN = 5;

// ?q=nethmi in the address: what was typed, trimmed and cut to the length the lists accept, or nothing.
export const parseSearch = parseInvoiceSearch;

export type SearchKind = "orders" | "invoices" | "customers";

export function searchAllHref(kind: SearchKind, q: string): string {
  if (kind === "orders") return ordersHref({ q });
  if (kind === "invoices") return invoicesHref({ q });
  return customersHref({ q });
}

// What the page says about a result that was found: how many of the first page there are, and that there may be more (a list's page is 20).
export function foundWords(shown: number, onFirstPage: number, morePages: boolean): string {
  if (morePages) return `${onFirstPage}+ found`;
  return `${onFirstPage} found${onFirstPage > shown ? `, showing ${shown}` : ""}`;
}
