import Link from "next/link";

import { StatusChip } from "@/components/ui/status-chip";
import { EmptyState } from "@/components/ui/states";
import { formatPrice } from "@/lib/money";
import { formatDate } from "@/lib/order-status";
import type { OrderSummary } from "@/lib/orders";

// The Orders list of the account (Public-v2-Booking, "Account"): a row for each order, a card that opens it: the reference in the mono face,
// when it was placed and what was in it, the total (the API's own figure, never added up here, rule R7), the status chip and a chevron.
export function OrderHistory({ orders }: { orders: OrderSummary[] }) {
  if (orders.length === 0) {
    return (
      <div className="mt-10">
        <EmptyState page title="No orders yet" action={{ href: "/shop", label: "Shop skincare", button: true }}>
          When you order something it appears here, with where it has got to.
        </EmptyState>
      </div>
    );
  }

  return (
    <ul className="mt-8 flex flex-col gap-3.5">
      {orders.map((order) => (
        <li key={order.orderNo}>
          <Link
            href={`/account/orders/${order.orderNo}`}
            className="press flex flex-wrap items-center justify-between gap-4 rounded-card border border-line-1 bg-paper px-6 py-[22px] transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring"
          >
            <div className="min-w-0">
              <div className="font-ref text-[16px] font-medium tracking-[0.02em] text-ink">{order.orderNo}</div>
              <div className="mt-[5px] text-[15px] text-ink-3">{`${formatDate(order.createdAt)} · ${order.itemsSummary}`}</div>
            </div>
            <div className="flex items-center gap-[18px]">
              <span className="text-[17px] font-medium">{formatPrice(order.total)}</span>
              <StatusChip kind="order" status={order.status} />
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="text-ink-3" aria-hidden="true">
                <path d="m10 6 6 6-6 6" />
              </svg>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

const PAGER_WORDS = {
  orders: { newer: "Newer orders", older: "Older orders", label: "Order pages" },
  bookings: { newer: "Newer bookings", older: "Older bookings", label: "Booking pages" },
  movements: { newer: "Newer movements", older: "Older movements", label: "Movement pages" },
  purchases: { newer: "Newer purchases", older: "Older purchases", label: "Purchase pages" },
  invoices: { newer: "Newer invoices", older: "Older invoices", label: "Invoice pages" },
  customers: { newer: "Previous customers", older: "Next customers", label: "Customer pages" },
} as const;

// Links to the next and previous page of a list (orders, bookings on the account's other tab, stock movements, invoices or customers), as
// round quiet buttons in the middle (Public-v2-Booking, "Account"). The board's "Page 1 of 3" is not drawn: it only appears once there is
// more than one page, and the two links are the least that keeps an old row reachable.
export function OrderPager({
  newer,
  older,
  noun = "orders",
}: {
  newer: string | null;
  older: string | null;
  noun?: "orders" | "bookings" | "movements" | "purchases" | "invoices" | "customers";
}) {
  if (!newer && !older) return null;
  const words = PAGER_WORDS[noun];
  const button =
    "press inline-flex h-action items-center rounded-pill border border-line-1 bg-paper px-5 text-[15px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring";

  return (
    <nav aria-label={words.label} className="mt-9 flex flex-wrap items-center justify-center gap-3">
      {newer ? (
        <Link href={newer} className={button}>
          {words.newer}
        </Link>
      ) : null}
      {older ? (
        <Link href={older} className={button}>
          {words.older}
        </Link>
      ) : null}
    </nav>
  );
}
