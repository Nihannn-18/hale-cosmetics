import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminOrderDetail } from "@/components/admin-order-detail";
import { AdminLoadError } from "@/components/admin-load-error";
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
        <Link href="/admin/orders" className="link-draw inline-flex items-center text-[14px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
          Orders
        </Link>
        <div className="mt-3.5">
          <AdminLoadError title="We could not load this order" />
        </div>
      </div>
    );
  }

  const { order } = result;
  const invoice = invoiceControl(await loadLiveInvoice({ type: "ORDER", id: order.id, refNo: order.orderNo }), canCreateInvoice({ type: "ORDER", status: order.status }));
  return (
    <AdminOrderDetail
      order={order}
      invoiceStatus={invoice.invoice?.status ?? null}
      actions={
        <OrderActions
          order={order}
          middle={<SourceInvoiceActions source={{ type: "ORDER", id: order.id }} reference={order.orderNo} total={order.total} invoice={invoice.invoice} canCreate={invoice.canCreate} />}
        />
      }
    />
  );
}
