import type { Metadata } from "next";

import { AdminSearchResults, SearchPrompt } from "@/components/admin-search-results";
import { loadAdminCustomers, loadAdminInvoices, loadAdminOrders } from "@/lib/admin-load";
import { parseSearch } from "@/lib/admin-search";

export const metadata: Metadata = { title: "Search" };

// The dashboard's search (decided with the developer on 2026-11-23): what was typed in the top bar's box, asked of the orders, the invoices and the
// customers at once. Each kind is read on its own, so one that cannot be loaded does not hide the others. Nothing typed is a prompt.
export default async function SearchPage({ searchParams }: PageProps<"/admin/search">) {
  const q = parseSearch((await searchParams).q);
  if (!q) return <SearchPrompt />;

  const [orders, invoices, customers] = await Promise.all([loadAdminOrders(undefined, q, 1), loadAdminInvoices(undefined, q, 1), loadAdminCustomers(q, 1)]);

  return (
    <AdminSearchResults
      q={q}
      orders={orders.status === "ready" ? { rows: orders.orders, morePages: orders.totalPages > 1 } : null}
      invoices={invoices.status === "ready" ? { rows: invoices.invoices, morePages: invoices.totalPages > 1 } : null}
      customers={customers.status === "ready" ? { rows: customers.customers, morePages: customers.totalPages > 1 } : null}
    />
  );
}
