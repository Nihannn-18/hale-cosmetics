import Link from "next/link";

import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { SearchForm } from "@/components/search-form";
import { formatPrice } from "@/lib/money";
import {
  balanceText,
  formatIssuedDay,
  INVOICE_FILTERS,
  invoicesHref,
  invoiceStatusWord,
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
        <SearchForm
          action="/admin/invoices"
          q={q}
          placeholder="Search by number, customer or reference"
          label="Search invoices"
          keep={status ? { name: "status", value: status } : undefined}
        />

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
