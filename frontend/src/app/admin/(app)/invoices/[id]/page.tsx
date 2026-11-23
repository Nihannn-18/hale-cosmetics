import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminInvoiceDetail } from "@/components/admin-invoice-detail";
import { InvoiceActions } from "@/components/invoice-actions";
import { AdminLoadError } from "@/components/admin-load-error";
import { loadAdminInvoice } from "@/lib/admin-load";
import { parseInvoiceId } from "@/lib/invoices";

export const metadata: Metadata = { title: "Invoice" };

// One invoice, with the buttons that could work on it. An id that is not a number, or an invoice that does not exist, is the
// dashboard's "not here" page; an outage is an error, never "not here".
export default async function InvoicePage({ params }: PageProps<"/admin/invoices/[id]">) {
  const id = parseInvoiceId((await params).id);
  if (id === null) notFound();

  const result = await loadAdminInvoice(id);
  if (result.status === "missing") notFound();

  if (result.status === "error") return <AdminLoadError title="We could not load this invoice" />;

  const { invoice } = result;
  return (
    <AdminInvoiceDetail
      invoice={invoice}
      actions={<InvoiceActions invoice={{ id: invoice.id, invoiceNo: invoice.invoiceNo, status: invoice.status, balance: invoice.balance, voidedReason: invoice.voidedReason }} />}
    />
  );
}
