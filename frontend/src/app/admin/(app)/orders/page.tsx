import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminOrderList } from "@/components/admin-order-list";
import { AdminLoadError } from "@/components/admin-load-error";
import { OrderPager } from "@/components/order-history";
import { loadAdminOrders } from "@/lib/admin-load";
import { ordersHref, parseOrderSearch, parseStatusFilter } from "@/lib/admin-orders";
import { pagerFor, parsePage } from "@/lib/my-orders";

export const metadata: Metadata = { title: "Orders" };

// The owner's order list: newest first, in pages of 20, optionally of one status (?status=READY) and matching a search (?q=Nethmi: an order
// number, a name or a phone). Each row opens the order.
export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const params = await searchParams;
  const status = parseStatusFilter(params.status);
  const q = parseOrderSearch(params.q);
  const page = parsePage(params.page);
  const result = await loadAdminOrders(status, q, page);

  // A page number past the last one (an old bookmark) goes back to the first page of the same status and search.
  if (result.status === "ready" && result.orders.length === 0 && page > 1) redirect(ordersHref({ status, q }));

  if (result.status !== "ready") {
    return <AdminLoadError title="We could not load the orders" />;
  }

  return (
    <div>
      <AdminOrderList orders={result.orders} status={status} q={q} />
      <OrderPager {...pagerFor(page, result.totalPages, (target) => ordersHref({ status, q, page: target }))} />
    </div>
  );
}
