import Link from "next/link";
import type { ReactNode } from "react";

import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import { formatPrice } from "@/lib/money";
import { formatLocalPhone } from "@/lib/phone";
import { formatIssuedDate, paymentTitle, sourceWord, type Invoice } from "@/lib/invoices";

const BACK_LINK =
  "text-[11px] uppercase tracking-[0.16em] text-espresso-900/55 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-700";
const SECTION = "border-b border-espresso-900/12 pb-3 text-[11px] uppercase tracking-[0.18em] text-espresso-900/45";
const LABEL = "text-[10px] uppercase tracking-[0.14em] text-espresso-900/50";

// An amount of nothing, as the API writes it ("0.00"). Compared as text, never as a number.
const NOTHING = /^0+(\.0+)?$/;

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className={LABEL}>{label}</dt>
      <dd className="mt-[6px] text-[14px]">{children}</dd>
    </div>
  );
}

function Row({ label, tone, children }: { label: string; tone?: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-espresso-900/62">{label}</span>
      <span className={tone}>{children}</span>
    </div>
  );
}

// The invoice screen of the dashboard design: who and when, the status and the buttons, a note that the document and its payments
// are separate, then Totals and Payment history side by side. What the design lacks and the owner needs (the customer's phone and
// email, the lines, and why a void invoice was voided) is added around it. Every figure is the API's own (rule R7): the page adds
// nothing up, so the delivery fee, which is a line of the invoice, is a line here and not a row of the totals. The buttons are
// whatever the page puts in `actions`.
export function AdminInvoiceDetail({ invoice, actions }: { invoice: Invoice; actions: ReactNode }) {
  const isVoid = invoice.status === "VOID";

  return (
    <div className="max-w-[980px]">
      <Link href="/admin/invoices" className={BACK_LINK}>
        ← Invoices
      </Link>

      <div className="mt-[18px] flex flex-wrap items-start justify-between gap-5">
        <div>
          <div className="font-mono text-[13px] text-espresso-900/60">{invoice.invoiceNo}</div>
          <h2 className="mt-2 font-display text-[34px] font-light">{invoice.customer.fullName}</h2>
          <div className="mt-2 text-[14px] text-espresso-900/62">{`Issued ${formatIssuedDate(invoice.issueDate)} · ${sourceWord(invoice.source)}`}</div>
        </div>
        <div className="flex flex-wrap items-center gap-[10px]">
          <InvoiceStatusBadge status={invoice.status} variant="dot" />
          {actions}
        </div>
      </div>

      <p className="mt-[14px] text-[12px] text-espresso-900/55">
        The document and its payment status are separate. Voiding the document does not delete recorded payments.
      </p>

      {isVoid && invoice.voidedReason ? (
        <div className="mt-5 rounded-md border border-clay-500/45 bg-clay-500/6 px-[18px] py-4">
          <div className="text-[14px] text-clay-700">This invoice was voided</div>
          <div className="mt-[6px] whitespace-pre-line text-[13px] text-espresso-900/68">{invoice.voidedReason}</div>
        </div>
      ) : null}

      <dl className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-6 gap-y-5 border-t border-hairline pt-6">
        <Detail label="Phone">{formatLocalPhone(invoice.customer.phone)}</Detail>
        {invoice.customer.email ? <Detail label="Email">{invoice.customer.email}</Detail> : null}
      </dl>

      <table className="mt-8 w-full border-t border-hairline text-[14px]">
        <thead className="sr-only">
          <tr>
            <th>Description</th>
            <th>Quantity</th>
            <th>Unit price</th>
            <th>Line total</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.map((line, index) => (
            <tr key={index} className="border-b border-espresso-900/8">
              <td className="min-w-0 py-[15px] pr-4">{line.description}</td>
              <td className="w-[60px] py-[15px] text-right">{line.quantity}</td>
              <td className="w-[20%] py-[15px] text-right">{formatPrice(line.unitPrice)}</td>
              <td className="w-[20%] py-[15px] text-right">{formatPrice(line.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-[30px] grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-8">
        <div className="min-w-0">
          <div className={SECTION}>Totals</div>
          <div className="mt-4 grid gap-[9px] text-[14px]">
            <Row label="Subtotal">{formatPrice(invoice.subtotal)}</Row>
            {NOTHING.test(invoice.discount) ? null : <Row label="Discount">{`− ${formatPrice(invoice.discount)}`}</Row>}
            <Row label="Total">{formatPrice(invoice.total)}</Row>
            <Row label="Paid" tone="text-forest-700">
              {formatPrice(invoice.paid)}
            </Row>
            <Row label="Balance due" tone={isVoid || NOTHING.test(invoice.balance) ? "text-espresso-900/55" : "text-clay-700"}>
              {isVoid ? "Not collectable — voided" : formatPrice(invoice.balance)}
            </Row>
          </div>
        </div>

        <div className="min-w-0">
          <div className={SECTION}>Payment history</div>
          {invoice.payments.length === 0 ? (
            <p className="mt-4 text-[14px] text-espresso-900/60">No payments have been recorded yet.</p>
          ) : (
            invoice.payments.map((payment, index) => (
              <div key={index} className="flex justify-between gap-4 border-b border-espresso-900/8 py-[14px] text-[14px]">
                <div>
                  <div>{formatPrice(payment.amount)}</div>
                  <div className="mt-[3px] text-[12px] text-espresso-900/55">{paymentTitle(payment)}</div>
                </div>
                <div className="text-[13px] text-espresso-900/60">{formatIssuedDate(payment.paidOn)}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
