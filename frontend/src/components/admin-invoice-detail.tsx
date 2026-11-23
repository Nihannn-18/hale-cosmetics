import Link from "next/link";
import type { ReactNode } from "react";

import { AdminCard } from "@/components/admin-card";
import { AdminCustomerCard } from "@/components/admin-customer-card";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { formatIssuedDate, isNoMoney, paymentMethodWord, type Invoice } from "@/lib/invoices";
import { formatPrice } from "@/lib/money";
import { whatsAppLink } from "@/lib/order-actions";

// One invoice (Admin-v2-Billing, "Invoice detail"): a way back, the number with when it was raised and what for, the status chip; on the left
// What it covers (the lines, then Invoiced, Received and what is outstanding) and Payments received; on the right the customer and What you can
// do. Every figure is the API's own (rule R7): the page adds nothing up, so the delivery fee, which is a line of the invoice, is a line here and
// not a row of the totals. A discount, which the board lacks and an invoice can have, is a row of its own. The board's "Bill to" address is not
// drawn: an invoice does not carry one. "Record another payment" on a paid invoice is not offered: the API refuses a payment above what is owed
// (R4). The buttons are whatever the page puts in `actions`.
export function AdminInvoiceDetail({ invoice, actions }: { invoice: Invoice; actions: ReactNode }) {
  // A void invoice owes nothing: the API says so in the balance, and so does the board's "Nothing outstanding".
  const nothingOwed = isNoMoney(invoice.balance);

  return (
    <div>
      <Link href="/admin/invoices" className="link-draw inline-flex items-center gap-[7px] text-[14px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 6 8 12l6 6" />
        </svg>
        Invoices
      </Link>

      <div className="mt-3.5 flex flex-wrap items-end justify-between gap-3.5">
        <div>
          <div className="font-ref text-[26px] font-medium tracking-[0.02em]">{invoice.invoiceNo}</div>
          <div className="mt-[5px] text-[14px] text-ink-3">{`Raised ${formatIssuedDate(invoice.issueDate)} for ${invoice.source.refNo}`}</div>
        </div>
        <StatusChip kind="invoice" status={invoice.status} />
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start gap-5 @max-[900px]/page:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-5">
          <AdminCard title="What it covers">
            <Table className="text-[14px]!">
              <THead>
                <tr>
                  <Th>Line</Th>
                  <Th className="text-right">Unit</Th>
                  <Th className="text-right">Qty</Th>
                  <Th className="text-right">Total</Th>
                </tr>
              </THead>
              <TBody>
                {invoice.lines.map((line, index) => (
                  <Tr key={index}>
                    <Td>{line.description}</Td>
                    <Td className="whitespace-nowrap text-right">{formatPrice(line.unitPrice)}</Td>
                    <Td className="text-right">{line.quantity}</Td>
                    <Td className="whitespace-nowrap text-right font-medium">{formatPrice(line.lineTotal)}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
            <div className="flex flex-col gap-1.5 border-t border-line-1 px-[18px] py-3.5 text-[14px]">
              {isNoMoney(invoice.discount) ? null : (
                <>
                  <div className="flex justify-between">
                    <span className="text-ink-3">Subtotal</span>
                    <span>{formatPrice(invoice.subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-3">Discount</span>
                    <span>{`− ${formatPrice(invoice.discount)}`}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-ink-3">Invoiced</span>
                <span>{formatPrice(invoice.total)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-3">Received</span>
                <span className={isNoMoney(invoice.paid) ? "text-ink-off" : "text-green"}>{isNoMoney(invoice.paid) ? "—" : formatPrice(invoice.paid)}</span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between border-t border-line-soft pt-2.5 text-[17px] font-semibold">
                <span>{nothingOwed ? "Nothing outstanding" : "Outstanding"}</span>
                <span className={nothingOwed ? "text-green" : "text-amber"}>{formatPrice(invoice.balance)}</span>
              </div>
            </div>
          </AdminCard>

          <AdminCard title="Payments received">
            {invoice.payments.length === 0 ? (
              <div className="px-[18px] py-8 text-center text-[14px] text-ink-3">Nothing received against this invoice yet.</div>
            ) : (
              <Table className="text-[14px]!">
                <THead>
                  <tr>
                    <Th>Date</Th>
                    <Th>How</Th>
                    <Th>Reference</Th>
                    <Th className="text-right">Amount</Th>
                  </tr>
                </THead>
                <TBody>
                  {invoice.payments.map((payment, index) => (
                    <Tr key={index}>
                      <Td className="whitespace-nowrap text-ink-3">{formatIssuedDate(payment.paidOn)}</Td>
                      <Td>{paymentMethodWord(payment.method)}</Td>
                      <Td className="font-ref text-[12px] text-ink-3">{payment.reference ?? "—"}</Td>
                      <Td className="whitespace-nowrap text-right font-medium">{formatPrice(payment.amount)}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            )}
          </AdminCard>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <AdminCustomerCard
            title="Customer"
            customer={{ id: invoice.customer.id, fullName: invoice.customer.fullName, phone: invoice.customer.phone, email: invoice.customer.email ?? "" }}
            whatsApp={whatsAppLink(invoice.customer.phone, invoice.customer.fullName, invoice.invoiceNo, "invoice")}
          />

          <AdminCard title="What you can do">
            <div className="px-[18px] py-4">{actions}</div>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
