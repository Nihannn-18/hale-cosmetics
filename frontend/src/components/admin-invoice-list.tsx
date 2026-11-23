import Link from "next/link";

import { AdminSearchForm } from "@/components/admin-search-form";
import { InvoiceQuickPay } from "@/components/invoice-quick-pay";
import { QuickActions } from "@/components/quick-actions";
import { FilterPill } from "@/components/ui/filter-pill";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { canRecordPayment, formatIssuedDate, INVOICE_FILTERS, invoicesHref, invoiceStatusWord, paidText, type InvoiceRow, type InvoiceStatus } from "@/lib/invoices";
import { formatPrice } from "@/lib/money";

// What the list says when it has no rows: it names the search and the status, so the owner knows what to change.
function emptyTitle(status: InvoiceStatus | undefined, q: string | undefined): string {
  const what = status ? `${invoiceStatusWord(status).toLowerCase()} invoices` : "invoices";
  return q ? `No ${what} match “${q}”` : status ? `No ${what}` : "No invoices yet";
}

// The Invoices list of the dashboard (Admin-v2-Billing): the status pills, the amount still outstanding, then a table in a card where each row
// opens the invoice: the number in the mono face (the link, stretched over its row), what it is for (the order or booking), the customer,
// when it was raised, the amount, what has been paid ("—" when nothing), the status chip, and at the end **Record a payment** for an invoice that is owed on (the same dialog as the invoice's page, decided with the developer on
// 2026-11-23) with a chevron. Below 900 px of the page the rows
// stack. Every figure is the API's own (rule R7): the outstanding amount is the Overview's, the amounts are the invoice's. The board's
// counts on the pills are not drawn (the API sends a page at a time), and the search box, which the board lacks and the API has, stands
// beside the outstanding amount: it is a plain form (`?q=`) and the pills keep it.
export function AdminInvoiceList({
  invoices,
  status,
  q,
  outstanding,
}: {
  invoices: InvoiceRow[];
  status: InvoiceStatus | undefined;
  q: string | undefined;
  // What is still owed on the unpaid and part-paid invoices, as the API's summary gives it; null when the summary could not be read.
  outstanding: string | null;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          {INVOICE_FILTERS.map((filter) => (
            <FilterPill key={filter.label} href={invoicesHref({ status: filter.status, q })} selected={filter.status === status}>
              {filter.label}
            </FilterPill>
          ))}
        </nav>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-x-5 gap-y-2">
          {outstanding !== null ? (
            <div className="text-[14px] text-ink-3">
              Outstanding <strong className="font-semibold text-amber">{formatPrice(outstanding)}</strong>
            </div>
          ) : null}
          <AdminSearchForm
            action="/admin/invoices"
            q={q}
            placeholder="Number, customer or reference"
            label="Search invoices"
            keep={status ? { name: "status", value: status } : undefined}
          />
        </div>
      </div>

      {invoices.length === 0 ? (
        <div className="mt-4 rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
          <div className="text-[17px] font-semibold">{emptyTitle(status, q)}</div>
          <div className="mt-2 text-[14px] text-ink-3">{status || q ? "Try another status, or clear the search." : "Invoices you make from an order or an appointment appear here."}</div>
        </div>
      ) : (
        <QuickActions>
        <div className="mt-4 overflow-hidden rounded-card border border-line-1 bg-paper">
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Invoice</Th>
                <Th>For</Th>
                <Th>Customer</Th>
                <Th>Raised</Th>
                <Th className="text-right">Amount</Th>
                <Th className="text-right">Paid</Th>
                <Th>Status</Th>
                <Th>
                  <span className="sr-only">Next step</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              {invoices.map((invoice) => (
                <Tr key={invoice.id} className="relative cursor-pointer">
                  <Td className="whitespace-nowrap font-ref text-[13px]">
                    <Link
                      href={`/admin/invoices/${invoice.id}`}
                      className="focus-visible:focus-ring after:absolute after:inset-0 after:content-[''] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                    >
                      {invoice.invoiceNo}
                    </Link>
                  </Td>
                  <Td className="whitespace-nowrap font-ref text-[13px] text-ink-3">{invoice.source.refNo}</Td>
                  <Td className="whitespace-nowrap">{invoice.customerName}</Td>
                  <Td className="whitespace-nowrap text-ink-3">{formatIssuedDate(invoice.issueDate)}</Td>
                  <Td className="whitespace-nowrap text-right font-medium">{formatPrice(invoice.total)}</Td>
                  <Td className={paidText(invoice) === "—" ? "whitespace-nowrap text-right text-ink-off" : "whitespace-nowrap text-right"}>{paidText(invoice)}</Td>
                  <Td>
                    <StatusChip kind="invoice" status={invoice.status} size="sm" />
                  </Td>
                  <Td className="whitespace-nowrap text-right @max-[900px]/page:ml-auto">
                    <span className="inline-flex items-center gap-2.5">
                      {canRecordPayment(invoice.status) ? <InvoiceQuickPay id={invoice.id} invoiceNo={invoice.invoiceNo} balance={invoice.balance} /> : null}
                      <svg className="text-ink-off @max-[900px]/page:hidden" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m10 6 6 6-6 6" />
                      </svg>
                    </span>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </div>
        </QuickActions>
      )}
    </div>
  );
}
