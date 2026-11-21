import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminOrderList } from "@/components/admin-order-list";
import { LoadError } from "@/components/load-error";
import { OrderPager } from "@/components/order-history";
import { loadAdminOrders } from "@/lib/admin-load";
import { ordersHref, parseStatusFilter } from "@/lib/admin-orders";
import { pagerFor, parsePage } from "@/lib/my-orders";

export const metadata: Metadata = { title: "Orders" };

// The owner's order list: newest first, in pages of 20, optionally of one status (?status=READY). Each row opens the order.
export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const params = await searchParams;
  const status = parseStatusFilter(params.status);
  const page = parsePage(params.page);
  const result = await loadAdminOrders(status, page);

  // A page number past the last one (an old bookmark) goes back to the first page of the same filter.
  if (result.status === "ready" && result.orders.length === 0 && page > 1) redirect(ordersHref({ status }));

  if (result.status !== "ready") {
    return <LoadError title="We could not load the orders.">Check your connection and try again.</LoadError>;
  }

  return (
    <div>
      <AdminOrderList orders={result.orders} status={status} />
      <OrderPager {...pagerFor(page, result.totalPages, (target) => ordersHref({ status, page: target }))} />
    </div>
  );
}
