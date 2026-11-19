import Link from "next/link";

import { outlineButton } from "@/components/button-styles";
import { StatusBadge } from "@/components/status-badge";
import { formatPrice } from "@/lib/money";
import { formatDate } from "@/lib/order-status";
import type { OrderSummary } from "@/lib/orders";

function EmptyOrders() {
  return (
    <div className="mt-[26px] rounded-md border border-hairline px-7 py-18 text-center">
      <div aria-hidden="true" className="mx-auto mb-[18px] size-[30px] rounded-full border border-espresso-900/25" />
      <p className="font-display text-[26px]">No orders yet</p>
      <p className="mt-2 text-[14px] text-espresso-900/62">Orders you place while you are logged in will show here.</p>
      <Link href="/shop" className={`${outlineButton} mt-5`}>
        Go to the shop
      </Link>
    </div>
  );
}

// The Orders list of the Account design: reference, the items, the date, the total and the status. Each row opens that order.
// The total is the API's own figure, shown and never added up (rule R7).
export function OrderHistory({ orders }: { orders: OrderSummary[] }) {
  if (orders.length === 0) return <EmptyOrders />;

  return (
    <ul className="mt-[26px]">
      {orders.map((order) => (
        <li key={order.orderNo}>
          <Link
            href={`/account/orders/${order.orderNo}`}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-5 border-b border-espresso-900/10 py-5 transition-colors duration-(--motion-micro) ease-hale hover:bg-champagne-500/7"
          >
            <div className="min-w-0">
              <div className="font-mono text-[13px]">{order.orderNo}</div>
              <div className="mt-[6px] text-[14px] text-espresso-900/70">{order.itemsSummary}</div>
              <div className="mt-[5px] text-[12px] text-espresso-900/50">{formatDate(order.createdAt)}</div>
            </div>
            <div className="text-right">
              <div className="text-[16px]">{formatPrice(order.total)}</div>
              <div className="mt-2">
                <StatusBadge status={order.status} />
              </div>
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
  invoices: { newer: "Newer invoices", older: "Older invoices", label: "Invoice pages" },
  customers: { newer: "Previous customers", older: "Next customers", label: "Customer pages" },
} as const;

// Links to the next and previous page of a list (orders, bookings on the account's other tab, stock movements, invoices or customers). The designs have no pager (the
// list is short), so this is the least that keeps an old row reachable: it only appears once there is more than one page.
export function OrderPager({
  newer,
  older,
  noun = "orders",
}: {
  newer: string | null;
  older: string | null;
  noun?: "orders" | "bookings" | "movements" | "invoices" | "customers";
}) {
  if (!newer && !older) return null;
  const words = PAGER_WORDS[noun];

  return (
    <nav aria-label={words.label} className="mt-8 flex flex-wrap gap-3">
      {newer ? (
        <Link href={newer} className={outlineButton}>
          {words.newer}
        </Link>
      ) : null}
      {older ? (
        <Link href={older} className={outlineButton}>
          {words.older}
        </Link>
      ) : null}
    </nav>
  );
}
