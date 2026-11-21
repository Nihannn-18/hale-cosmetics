import Link from "next/link";

import { StatusBadge } from "@/components/status-badge";
import { ORDER_FILTERS, ordersHref, type AdminOrderRow } from "@/lib/admin-orders";
import { formatPrice } from "@/lib/money";
import { formatDate, statusWord } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/orders";

// The columns of the design: reference, customer, date, total and status. Below 900px the Date column is dropped (the date
// moves under the customer's name), so Status stays on a tablet screen instead of needing a sideways scroll.
const ROW =
  "grid grid-cols-[1.1fr_1.5fr_0.9fr_1fr] items-center gap-[14px] px-[18px] min-[900px]:grid-cols-[1.1fr_1.5fr_1fr_0.9fr_1fr]";

const PILL = "inline-flex min-h-[34px] items-center rounded-[3px] border px-[13px] text-[12px] transition-colors duration-(--motion-micro) ease-hale";

// The Orders screen of the dashboard: filter pills (the chosen one is dark), then a table where each row opens the order.
// Totals are the API's own figures, formatted and never added up (rule R7).
export function AdminOrderList({ orders, status }: { orders: AdminOrderRow[]; status: OrderStatus | undefined }) {
  return (
    <div>
      <nav aria-label="Filter by status" className="flex flex-wrap gap-[10px]">
        {ORDER_FILTERS.map((filter) => {
          const chosen = filter.status === status;
          return (
            <Link
              key={filter.label}
              href={ordersHref({ status: filter.status })}
              aria-current={chosen ? "page" : undefined}
              className={`${PILL} ${chosen ? "border-espresso-900 bg-espresso-900 text-ivory" : "border-espresso-900/20 hover:border-espresso-900/50"}`}
            >
              {filter.label}
            </Link>
          );
        })}
      </nav>

      {orders.length === 0 ? (
        <p className="mt-[22px] text-[14px] text-espresso-900/68">
          {status ? `There are no ${statusWord(status).toLowerCase()} orders.` : "There are no orders yet."}
        </p>
      ) : (
        <div className="mt-[22px] overflow-x-auto rounded-md border border-hairline">
          <div className="min-w-[480px]">
            <div className={`${ROW} border-b border-hairline py-3 text-[10px] uppercase tracking-[0.14em] text-espresso-900/68`}>
              <div>Reference</div>
              <div>Customer</div>
              <div className="hidden min-[900px]:block">Date</div>
              <div>Total</div>
              <div>Status</div>
            </div>
            {orders.map((order) => (
              <Link
                key={order.id}
                href={`/admin/orders/${order.id}`}
                className={`${ROW} border-b border-espresso-900/8 py-4 text-[14px] transition-colors duration-(--motion-micro) ease-hale last:border-b-0 hover:bg-sand-50`}
              >
                <div className="font-mono text-[12px]">{order.orderNo}</div>
                <div className="min-w-0">
                  {order.customerName}
                  <div className="mt-[3px] text-[11px] text-espresso-900/68 min-[900px]:hidden">{formatDate(order.createdAt)}</div>
                </div>
                <div className="hidden text-espresso-900/70 min-[900px]:block">{formatDate(order.createdAt)}</div>
                <div>{formatPrice(order.total)}</div>
                <div>
                  <StatusBadge status={order.status} />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
