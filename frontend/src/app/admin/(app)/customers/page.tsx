import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminCustomerList } from "@/components/admin-customer-list";
import { LoadError } from "@/components/load-error";
import { OrderPager } from "@/components/order-history";
import { loadAdminCustomers } from "@/lib/admin-load";
import { customersHref, parseCustomerSearch } from "@/lib/customers";
import { pagerFor, parsePage } from "@/lib/my-orders";

export const metadata: Metadata = { title: "Customers" };

// The owner's customer directory: by name, in pages of 20, optionally matching a search (?q=Nethmi). Each row opens the customer.
export default async function CustomersPage({ searchParams }: PageProps<"/admin/customers">) {
  const params = await searchParams;
  const q = parseCustomerSearch(params.q);
  const page = parsePage(params.page);
  const result = await loadAdminCustomers(q, page);

  // A page number past the last one (an old bookmark) goes back to the first page of the same search.
  if (result.status === "ready" && result.customers.length === 0 && page > 1) redirect(customersHref({ q }));

  if (result.status !== "ready") {
    return <LoadError title="We could not load the customers.">Check your connection and try again.</LoadError>;
  }

  return (
    <div>
      <AdminCustomerList customers={result.customers} q={q} />
      <OrderPager noun="customers" {...pagerFor(page, result.totalPages, (target) => customersHref({ q, page: target }))} />
    </div>
  );
}
