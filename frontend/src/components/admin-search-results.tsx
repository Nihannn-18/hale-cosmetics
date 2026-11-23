import Link from "next/link";

import { AdminCard as Card } from "@/components/admin-card";
import { AdminSearchForm } from "@/components/admin-search-form";
import { StatusChip } from "@/components/ui/status-chip";
import type { AdminOrderRow } from "@/lib/admin-orders";
import { foundWords, searchAllHref, SEARCH_SHOWN, type SearchKind } from "@/lib/admin-search";
import type { CustomerRow } from "@/lib/customers";
import type { InvoiceRow } from "@/lib/invoices";
import { formatPrice } from "@/lib/money";

// What a search found (decided with the developer on 2026-11-23): the orders, the invoices and the customers that match what was typed, five of
// each, each a link to its page, with "See all" under a kind that has more. A kind that could not be loaded says so in its own card and the
// others still show (null); a search that found nothing says so and what to try.

const QUIET = "px-[18px] py-6 text-center text-[14px] text-ink-3";
const ROW = "flex flex-wrap items-center gap-x-4 gap-y-1 px-[18px] py-3 transition-colors duration-(--t-state) ease-linear hover:bg-paper-2 focus-visible:focus-ring pointer-coarse:min-h-11";

// The top bar has the search box from 900 px of the page up, so the page's own box is for narrower screens, where the bar has only a magnifying
// glass that leads here. Two boxes with one name side by side would be noise for a screen reader.
const OWN_BOX = "@min-[900px]/page:hidden";

type Found<T> = { rows: T[]; morePages: boolean } | null;

function Section<T>({ kind, title, q, found, row }: { kind: SearchKind; title: string; q: string; found: Found<T>; row: (item: T) => React.ReactNode }) {
  if (found === null) {
    return (
      <Card title={title}>
        <p className={QUIET}>We could not search the {title.toLowerCase()}.</p>
      </Card>
    );
  }
  const shown = found.rows.slice(0, SEARCH_SHOWN);
  return (
    <Card title={title} note={found.rows.length === 0 ? "None found" : foundWords(shown.length, found.rows.length, found.morePages)}>
      {shown.length === 0 ? (
        <p className={QUIET}>No {title.toLowerCase()} match.</p>
      ) : (
        <ul className="divide-y divide-line-soft">
          {shown.map((item, index) => (
            <li key={index}>{row(item)}</li>
          ))}
        </ul>
      )}
      {found.rows.length > shown.length || found.morePages ? (
        <Link
          href={searchAllHref(kind, q)}
          className="flex items-center justify-between border-t border-line-1 px-[18px] py-3 text-[14px] font-medium text-fern hover:bg-paper-2 focus-visible:focus-ring pointer-coarse:min-h-11"
        >
          <span>See all {title.toLowerCase()}</span>
          <span>→</span>
        </Link>
      ) : null}
    </Card>
  );
}

export function SearchPrompt() {
  return (
    <div className="mx-auto max-w-[560px] py-6">
      <h2 className="text-[22px] font-light tracking-[-0.01em]">Find an order, an invoice or a customer</h2>
      <p className="mt-2 text-[15px] leading-6 text-ink-3">Type a reference number (like ORD-000012 or HC-0007), a name, a phone number typed any way, or an email.</p>
      <div className={`mt-5 ${OWN_BOX}`}>
        <AdminSearchForm action="/admin/search" q={undefined} placeholder="Reference, name, phone or email" label="Search the dashboard" />
      </div>
    </div>
  );
}

export function AdminSearchResults({
  q,
  orders,
  invoices,
  customers,
}: {
  q: string;
  orders: Found<AdminOrderRow>;
  invoices: Found<InvoiceRow>;
  customers: Found<CustomerRow>;
}) {
  const nothing = [orders, invoices, customers].every((found) => found !== null && found.rows.length === 0);

  return (
    <div className="flex flex-col gap-5">
      <div className={`max-w-[560px] ${OWN_BOX}`}>
        <AdminSearchForm action="/admin/search" q={q} placeholder="Reference, name, phone or email" label="Search the dashboard" />
      </div>
      <h2 className="text-[18px] font-semibold">
        Results for &ldquo;{q}&rdquo;
      </h2>
      {nothing ? (
        <p className="rounded-card border border-line-1 bg-paper px-[18px] py-7 text-center text-[14px] text-ink-3">
          Nothing matches &ldquo;{q}&rdquo;. Try a shorter part of the name, or the last digits of a phone number.
        </p>
      ) : null}
      <Section
        kind="orders"
        title="Orders"
        q={q}
        found={orders}
        row={(order: AdminOrderRow) => (
          <Link href={`/admin/orders/${order.id}`} className={ROW}>
            <span className="w-[116px] flex-none font-ref text-[13px]">{order.orderNo}</span>
            <span className="min-w-0 flex-1 text-[14px]">
              {order.customerName} <span className="text-ink-3">· {order.customerPhone}</span>
            </span>
            <span className="text-[14px] font-medium tabular-nums">{formatPrice(order.total)}</span>
            <StatusChip kind="order" status={order.status} size="sm" />
          </Link>
        )}
      />
      <Section
        kind="invoices"
        title="Invoices"
        q={q}
        found={invoices}
        row={(invoice: InvoiceRow) => (
          <Link href={`/admin/invoices/${invoice.id}`} className={ROW}>
            <span className="w-[116px] flex-none font-ref text-[13px]">{invoice.invoiceNo}</span>
            <span className="min-w-0 flex-1 text-[14px]">{invoice.customerName}</span>
            <span className="text-[14px] font-medium tabular-nums">{formatPrice(invoice.total)}</span>
            <StatusChip kind="invoice" status={invoice.status} size="sm" />
          </Link>
        )}
      />
      <Section
        kind="customers"
        title="Customers"
        q={q}
        found={customers}
        row={(customer: CustomerRow) => (
          <Link href={`/admin/customers/${customer.id}`} className={ROW}>
            <span className="min-w-0 flex-1 text-[14px] font-medium">{customer.fullName}</span>
            <span className="text-[14px] text-ink-3">{customer.phone}</span>
            {customer.email ? <span className="text-[14px] text-ink-3">{customer.email}</span> : null}
          </Link>
        )}
      />
    </div>
  );
}
