import Link from "next/link";

import { TrackTimeline } from "@/components/track-timeline";
import { StatusChip } from "@/components/ui/status-chip";
import { formatPrice } from "@/lib/money";
import { formatDate, trackSteps } from "@/lib/order-status";
import type { OrderResponse } from "@/lib/orders";
import { formatLocalPhone } from "@/lib/phone";

// One of the customer's own orders (Public-v2-Booking, "Order detail"): the reference as the heading, when it was placed and how, the status
// chip, the timeline, what was ordered with the API's line totals, where it went, and the totals (the API's own, rule R7). The board's
// pictures are left out (the order carries names and prices, not the products' pictures) and so is its "Paid by bank transfer" line: an
// order does not record a payment, an invoice does.
// The heading over the address. The board shows a finished delivery ("Where it went"); an order still on its way says where it goes, and a
// collection has no address, only the number we call.
export function addressHeading(order: Pick<OrderResponse, "fulfilmentType" | "status">): string {
  if (order.fulfilmentType === "COLLECTION") return "Your contact number";
  return order.status === "COMPLETED" ? "Where it went" : "Where it goes";
}

export function AccountOrder({ order }: { order: OrderResponse }) {
  const how = `${order.fulfilmentType === "DELIVERY" ? "Delivery" : "Collection"} · ${order.paymentPreference === "BANK_TRANSFER" ? "Bank transfer" : "Cash"}`;

  return (
    <div className="font-ui">
      <Link href="/account" className="link-draw inline-flex items-center gap-2 text-[15px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 6 8 12l6 6" />
        </svg>
        Your account
      </Link>

      <div className="mt-[22px] flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-ref text-[length:clamp(28px,3vw,40px)] font-medium leading-[1.16] tracking-[0.02em]">{order.orderNo}</h1>
          <div className="mt-2 t-body text-ink-3">{`Placed ${formatDate(order.createdAt)} · ${how}`}</div>
        </div>
        <StatusChip kind="order" status={order.status} />
      </div>

      <div className="mt-[34px] rounded-card border border-line-1 p-7 @max-[560px]/page:px-2">
        <TrackTimeline steps={trackSteps(order)} />
      </div>

      <div className="mt-[34px] grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start gap-14 @max-[900px]/page:grid-cols-[minmax(0,1fr)] @max-[900px]/page:gap-8">
        <div>
          <h2 className="text-[20px] font-semibold leading-7">What you ordered</h2>
          <ul className="mt-[18px]">
            {order.items.map((item) => (
              <li key={item.productName} className="flex items-center gap-[18px] border-t border-line-1 py-[18px]">
                <div className="min-w-0 flex-1">
                  <div className="text-[17px] font-medium">{item.productName}</div>
                  <div className="mt-[3px] t-small text-ink-3">{`${item.quantity} × ${formatPrice(item.unitPrice)}`}</div>
                </div>
                <div className="flex-none text-[17px] font-medium">{formatPrice(item.lineTotal)}</div>
              </li>
            ))}
          </ul>

          <h2 className="mt-[38px] text-[20px] font-semibold leading-7">{addressHeading(order)}</h2>
          <p className="mt-3 t-body text-ink-2">
            {formatLocalPhone(order.customerPhone)}
            {order.deliveryAddress ? (
              <>
                <br />
                {order.deliveryAddress}
              </>
            ) : null}
          </p>
        </div>

        <aside>
          <div className="rounded-card border border-line-1 p-[26px]">
            <div className="text-[17px] font-semibold">Totals</div>
            <table className="mt-4 w-full text-[16px] leading-[26px]">
              <tbody>
                <tr>
                  <th scope="row" className="py-1.5 text-left font-normal text-ink-3">
                    Subtotal
                  </th>
                  <td className="py-1.5 text-right">{formatPrice(order.subtotal)}</td>
                </tr>
                <tr>
                  <th scope="row" className="py-1.5 text-left font-normal text-ink-3">
                    Delivery
                  </th>
                  <td className="py-1.5 text-right">{order.deliveryFee === "0.00" ? "No delivery fee" : formatPrice(order.deliveryFee)}</td>
                </tr>
              </tbody>
            </table>
            <div className="mt-3.5 flex items-baseline justify-between border-t border-line-1 pt-4">
              <span className="text-[19px] font-semibold">Total</span>
              <span className="text-[22px] font-semibold">{formatPrice(order.total)}</span>
            </div>
            <Link
              href={`/track?ref=${encodeURIComponent(order.orderNo)}`}
              className="press mt-5 inline-flex h-[50px] w-full items-center justify-center rounded-pill border border-line-1 bg-paper text-[16px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring"
            >
              Track this order
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
