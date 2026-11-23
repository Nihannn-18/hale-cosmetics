import Link from "next/link";

import { AdminSearchForm } from "@/components/admin-search-form";
import { OrderQuickMove } from "@/components/order-quick-move";
import { QuickActions } from "@/components/quick-actions";
import { FilterPill } from "@/components/ui/filter-pill";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { fulfilmentWord, ORDER_FILTERS, ordersHref, paymentWord, type AdminOrderRow } from "@/lib/admin-orders";
import { clockStamp } from "@/lib/admin-appointments";
import { formatPrice } from "@/lib/money";
import { forwardMove } from "@/lib/order-actions";
import { formatDay, statusWord } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/orders";
import { formatLocalPhone } from "@/lib/phone";

// What the list says when it has no rows: it names the search and the status, so the owner knows what to change.
function emptyTitle(status: OrderStatus | undefined, q: string | undefined): string {
  const what = status ? `${statusWord(status).toLowerCase()} orders` : "orders";
  return q ? `No ${what} match "${q}"` : status ? `No ${what}` : "No orders yet";
}

// The Orders list of the dashboard (Admin-v2-Core): the status pills, then a table in a card where each row opens the order: reference in the
// mono face (the link, stretched over its row), customer with their phone, when it was placed, how it goes, how the customer said they would
// pay, the total at the right, the status chip, and at the end the order's next step as a button (decided with the developer on 2026-11-23: the
// same words as on the order's page, from the API's nextStatuses, never Cancel) with a chevron. An order that waits for the owner (Placed) is tinted
// as an appointment request is. Totals are the API's own figures, formatted and never added up (rule R7).
// Below 900 px of the page the rows stack. The board's counts on the pills are not drawn (the API sends a page at a time, so the
// page cannot know a total). The search box is a plain form (`?q=`) that the API matches to the number, the name or the phone, and the pills
// keep it. The board's Payment column, which shows an invoice's status (Unpaid, Paid), needs data the list does not
// carry: the column here is how the customer chose to pay, in plain words and not a chip, so it cannot be read as a payment status (R4).
export function AdminOrderList({ orders, status, q }: { orders: AdminOrderRow[]; status: OrderStatus | undefined; q?: string }) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          {ORDER_FILTERS.map((filter) => (
            <FilterPill key={filter.label} href={ordersHref({ status: filter.status, q })} selected={filter.status === status}>
              {filter.label}
            </FilterPill>
          ))}
        </nav>
        <AdminSearchForm
          action="/admin/orders"
          q={q}
          placeholder="Reference, name or phone"
          label="Search orders"
          keep={status ? { name: "status", value: status } : undefined}
        />
      </div>

      {orders.length === 0 ? (
        <div className="mt-4 rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
          <div className="text-[17px] font-semibold">{emptyTitle(status, q)}</div>
          <div className="mt-2 text-[14px] text-ink-3">{status || q ? "Try another status, or clear the search." : "Orders placed through the shop appear here."}</div>
        </div>
      ) : (
        <QuickActions>
        <div className="mt-4 overflow-hidden rounded-card border border-line-1 bg-paper">
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Reference</Th>
                <Th>Customer</Th>
                <Th>Placed</Th>
                <Th>How</Th>
                <Th>Pays by</Th>
                <Th className="text-right">Total</Th>
                <Th>Status</Th>
                <Th>
                  <span className="sr-only">Next step</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              {orders.map((order) => {
                const move = forwardMove(order.nextStatuses);
                return (
                <Tr key={order.id} waiting={order.status === "PLACED"} className="relative cursor-pointer">
                  <Td className="whitespace-nowrap font-ref text-[13px]">
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="focus-visible:focus-ring after:absolute after:inset-0 after:content-[''] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                    >
                      {order.orderNo}
                    </Link>
                  </Td>
                  <Td className="whitespace-nowrap">
                    <div>{order.customerName}</div>
                    <div className="text-[12px] text-ink-3">{formatLocalPhone(order.customerPhone)}</div>
                  </Td>
                  <Td className="whitespace-nowrap text-ink-3">{`${formatDay(order.createdAt)}, ${clockStamp(order.createdAt)}`}</Td>
                  <Td className="whitespace-nowrap text-ink-2">{fulfilmentWord(order.fulfilmentType)}</Td>
                  <Td className="whitespace-nowrap text-ink-2">{paymentWord(order.paymentPreference)}</Td>
                  <Td className="whitespace-nowrap text-right font-medium">{formatPrice(order.total)}</Td>
                  <Td>
                    <StatusChip kind="order" status={order.status} size="sm" onTint={order.status === "PLACED"} />
                  </Td>
                  <Td className="whitespace-nowrap text-right @max-[900px]/page:ml-auto">
                    <span className="inline-flex items-center gap-2.5">
                      {move ? <OrderQuickMove id={order.id} orderNo={order.orderNo} status={move} /> : null}
                      <svg className="text-ink-off @max-[900px]/page:hidden" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m10 6 6 6-6 6" />
                      </svg>
                    </span>
                  </Td>
                </Tr>
                );
              })}
            </TBody>
          </Table>
        </div>
        </QuickActions>
      )}
    </div>
  );
}
