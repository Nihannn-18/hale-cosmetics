import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminOrderDetail } from "@/components/admin-order-detail";
import { LoadError } from "@/components/load-error";
import { OrderActions } from "@/components/order-actions";
import { SourceInvoiceActions } from "@/components/source-invoice-actions";
import { loadAdminOrder, loadLiveInvoice } from "@/lib/admin-load";
import { parseOrderId } from "@/lib/admin-orders";
import { canCreateInvoice, invoiceControl } from "@/lib/source-invoice";

export const metadata: Metadata = { title: "Order" };

// One order, with the buttons the API says may be pressed next, and its invoice: a Create invoice button while there is none (and
// the order is not Cancelled), a link to it once there is. An id that is not a number, or an order that does not exist, is the
// dashboard's "not here" page; an outage is an error, never "not here".
export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const id = parseOrderId((await params).id);
  if (id === null) notFound();

  const result = await loadAdminOrder(id);
  if (result.status === "missing") notFound();

  if (result.status === "error") {
    return (
      <div>
        <Link
          href="/admin/orders"
          className="text-[11px] uppercase tracking-[0.16em] text-espresso-900/55 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-700"
        >
          ← Orders
        </Link>
        <LoadError title="We could not load this order.">Check your connection and try again.</LoadError>
      </div>
    );
  }

  const { order } = result;
  const invoice = invoiceControl(await loadLiveInvoice({ type: "ORDER", id: order.id, refNo: order.orderNo }), canCreateInvoice({ type: "ORDER", status: order.status }));
  return (
    <AdminOrderDetail
      order={order}
      actions={
        <>
          <OrderActions order={order} />
          <SourceInvoiceActions source={{ type: "ORDER", id: order.id }} invoice={invoice.invoice} canCreate={invoice.canCreate} />
        </>
      }
    />
  );
}
