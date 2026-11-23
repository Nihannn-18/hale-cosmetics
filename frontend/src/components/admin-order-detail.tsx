import Link from "next/link";
import type { ReactNode } from "react";

import { AdminCard } from "@/components/admin-card";
import { AdminCustomerCard } from "@/components/admin-customer-card";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { clockStamp } from "@/lib/admin-appointments";
import { fulfilmentWord, orderHistory, paymentWord, type AdminOrder } from "@/lib/admin-orders";
import type { InvoiceStatus } from "@/lib/invoices";
import { formatPrice } from "@/lib/money";
import { whatsAppLink } from "@/lib/order-actions";
import { formatDate } from "@/lib/order-status";

// One order (Admin-v2-Core, "Order detail"): a way back, the reference with when it was placed and how, the invoice's status (when there is
// an invoice) and the order's own status as chips; on the left What was ordered with the totals, and the History; on the right Customer and
// delivery, and What you can do. The totals are the API's own figures (rule R7), never added up here. The board's Discount line is not here:
// an order has no discount, only an invoice does. The board's pictures and sizes are not drawn (an order carries names and prices, copied
// when it was placed, not the products' pictures), and its payment chip is the invoice's status, shown only when there is an invoice (an
// order is not a payment, R4). The buttons are whatever the page puts in `actions`.
export function AdminOrderDetail({
  order,
  invoiceStatus,
  actions,
}: {
  order: AdminOrder;
  // Where the order's live invoice stands, if there is one.
  invoiceStatus: InvoiceStatus | null;
  actions: ReactNode;
}) {
  const delivery = order.fulfilmentType === "DELIVERY";
  const history = orderHistory(order.steps);

  return (
    <div>
      <Link href="/admin/orders" className="link-draw inline-flex items-center gap-[7px] text-[14px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 6 8 12l6 6" />
        </svg>
        Orders
      </Link>

      <div className="mt-3.5 flex flex-wrap items-end justify-between gap-3.5">
        <div>
          <div className="font-ref text-[26px] font-medium tracking-[0.02em]">{order.orderNo}</div>
          <div className="mt-[5px] text-[14px] text-ink-3">
            {`Placed ${formatDate(order.createdAt)}, ${clockStamp(order.createdAt)} · ${fulfilmentWord(order.fulfilmentType)} · ${paymentWord(order.paymentPreference)}`}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {invoiceStatus ? <StatusChip kind="invoice" status={invoiceStatus} /> : null}
          <StatusChip kind="order" status={order.status} />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start gap-5 @max-[900px]/page:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-5">
          <AdminCard title="What was ordered">
            <Table className="text-[14px]!">
              <THead>
                <tr>
                  <Th>Product</Th>
                  <Th className="text-right">Unit</Th>
                  <Th className="text-right">Qty</Th>
                  <Th className="text-right">Line</Th>
                </tr>
              </THead>
              <TBody>
                {order.items.map((item, index) => (
                  <Tr key={index}>
                    <Td className="font-medium">{item.productName}</Td>
                    <Td className="whitespace-nowrap text-right">{formatPrice(item.unitPrice)}</Td>
                    <Td className="text-right">{item.quantity}</Td>
                    <Td className="whitespace-nowrap text-right font-medium">{formatPrice(item.lineTotal)}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
            <div className="flex flex-col gap-1.5 border-t border-line-1 px-[18px] py-3.5 text-[14px]">
              <div className="flex justify-between">
                <span className="text-ink-3">Subtotal</span>
                <span>{formatPrice(order.subtotal)}</span>
              </div>
              {delivery ? (
                <div className="flex justify-between">
                  <span className="text-ink-3">Delivery</span>
                  <span>{formatPrice(order.deliveryFee)}</span>
                </div>
              ) : null}
              <div className="mt-1.5 flex items-baseline justify-between border-t border-line-soft pt-2.5 text-[17px] font-semibold">
                <span>Total</span>
                <span>{formatPrice(order.total)}</span>
              </div>
            </div>
          </AdminCard>

          <AdminCard title="History">
            <ul className="py-2">
              {history.map((item, index) => (
                <li key={index} className="flex gap-3.5 px-[18px] py-2.5 text-[14px]">
                  <span className="w-[136px] flex-none font-ref text-[12px] text-ink-3">{item.when}</span>
                  <span className="min-w-0 flex-1 text-ink-2">{item.what}</span>
                </li>
              ))}
            </ul>
          </AdminCard>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <AdminCustomerCard
            title="Customer and delivery"
            customer={order.customer}
            whatsApp={whatsAppLink(order.customer.phone, order.customer.fullName, order.orderNo)}
          >
            <div className="mt-3.5 border-t border-line-soft pt-3.5">
              <div className="text-[13px] font-semibold text-ink-3">{delivery ? "Deliver to" : "How it goes"}</div>
              <div className="mt-[5px] whitespace-pre-line text-[14px] leading-[22px] text-ink-2">
                {delivery ? (order.deliveryAddress ?? "No address was given.") : "The customer collects it."}
              </div>
              {order.notes ? (
                <>
                  <div className="mt-3.5 text-[13px] font-semibold text-ink-3">Their note</div>
                  <div className="mt-[5px] whitespace-pre-line text-[14px] leading-[22px] text-ink-2">{order.notes}</div>
                </>
              ) : null}
            </div>
          </AdminCustomerCard>

          <AdminCard title="What you can do">
            <div className="px-[18px] py-4">{actions}</div>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
