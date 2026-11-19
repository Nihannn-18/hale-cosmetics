import Link from "next/link";

import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { formatPrice } from "@/lib/money";
import {
  balanceText,
  formatIssuedDay,
  INVOICE_FILTERS,
  invoicesHref,
  invoiceStatusWord,
  MAX_SEARCH,
  type InvoiceRow,
  type InvoiceStatus,
} from "@/lib/invoices";

// The columns of the design: invoice, customer, issued, total, balance and payment status. Below 900px the Issued column is
// dropped (the date moves under the customer's name) and the spacing is tighter, so the status stays on a tablet screen instead of
// needing a sideways scroll. The status column never gets narrower than "Partially paid" needs.
const ROW =
  "grid grid-cols-[1fr_1.4fr_1fr_1fr_minmax(7.5rem,1.1fr)] items-center gap-[10px] px-[14px] min-[900px]:grid-cols-[1.2fr_1.5fr_1fr_1fr_1fr_minmax(7.5rem,1.1fr)] min-[900px]:gap-[14px] min-[900px]:px-[18px]";

const PILL = "inline-flex min-h-9 items-center rounded-[3px] border px-[13px] text-[12px] transition-colors duration-(--motion-micro) ease-hale";

// What the list says when it has no rows: it names the search and the status, so the owner knows what to change.
function emptyWords(status: InvoiceStatus | undefined, q: string | undefined): string {
  if (q) return `No invoices match “${q}”${status ? ` among ${invoiceStatusWord(status).toLowerCase()} invoices` : ""}.`;
  if (status) return `There are no ${invoiceStatusWord(status).toLowerCase()} invoices.`;
  return "There are no invoices yet.";
}

// The Invoices screen of the dashboard: a search and the filter pills (the chosen one is dark), then a table where each row opens
// the invoice. The search is a plain form that asks the list again, and the pills keep what was searched, so both work without a
// script. `now` is what "this year" means for the dates. Totals and balances are the API's own figures (rule R7).
export function AdminInvoiceList({
  invoices,
  status,
  q,
  now,
}: {
  invoices: InvoiceRow[];
  status: InvoiceStatus | undefined;
  q: string | undefined;
  now: Date;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form
          action="/admin/invoices"
          method="get"
          role="search"
          className="flex min-h-[38px] min-w-60 max-w-[340px] flex-1 items-center gap-[9px] rounded-[4px] border border-espresso-900/20 px-3 text-[13px] focus-within:border-espresso-900/50"
        >
          <button type="submit" aria-label="Search" className="flex size-6 flex-none items-center justify-center text-espresso-900/60">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16l4.5 4.5" />
            </svg>
          </button>
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={MAX_SEARCH}
            placeholder="Search by number, customer or reference"
            aria-label="Search invoices"
            className="min-w-0 flex-1 bg-transparent py-2"
          />
          {status ? <input type="hidden" name="status" value={status} /> : null}
        </form>

        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          {INVOICE_FILTERS.map((filter) => {
            const chosen = filter.status === status;
            return (
              <Link
                key={filter.label}
                href={invoicesHref({ status: filter.status, q })}
                aria-current={chosen ? "page" : undefined}
                className={`${PILL} ${chosen ? "border-espresso-900 bg-espresso-900 text-ivory" : "border-espresso-900/20 hover:border-espresso-900/50"}`}
              >
                {filter.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {invoices.length === 0 ? (
        <p className="mt-[22px] text-[14px] text-espresso-900/60">{emptyWords(status, q)}</p>
      ) : (
        <div className="mt-[22px] overflow-x-auto rounded-md border border-hairline">
          <div className="min-w-[484px]">
            <div className={`${ROW} border-b border-hairline py-3 text-[10px] uppercase tracking-[0.14em] text-espresso-900/50`}>
              <div>Invoice</div>
              <div>Customer</div>
              <div className="hidden min-[900px]:block">Issued</div>
              <div>Total</div>
              <div>Balance</div>
              <div>Payment status</div>
            </div>
            {invoices.map((invoice) => {
              const owed = balanceText(invoice) !== "—";
              return (
                <Link
                  key={invoice.id}
                  href={`/admin/invoices/${invoice.id}`}
                  className={`${ROW} border-b border-espresso-900/8 py-4 text-[14px] transition-colors duration-(--motion-micro) ease-hale last:border-b-0 hover:bg-sand-50`}
                >
                  <div className="font-mono text-[12px]">{invoice.invoiceNo}</div>
                  <div className="min-w-0">
                    {invoice.customerName}
                    <div className="mt-[3px] text-[11px] text-espresso-900/50 min-[900px]:hidden">{formatIssuedDay(invoice.issueDate, now)}</div>
                  </div>
                  <div className="hidden text-espresso-900/70 min-[900px]:block">{formatIssuedDay(invoice.issueDate, now)}</div>
                  <div className="whitespace-nowrap">{formatPrice(invoice.total)}</div>
                  <div className={`whitespace-nowrap ${owed ? "text-clay-700" : "text-espresso-900/40"}`}>{balanceText(invoice)}</div>
                  <div>
                    <InvoiceStatusBadge status={invoice.status} />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
