"use client";

import Link from "next/link";
import { useState } from "react";

import { MOVE_BUTTON } from "@/components/admin-buttons";
import { CreateInvoiceDialog } from "@/components/create-invoice-dialog";
import { Notice } from "@/components/ui/notice";
import { StatusChip } from "@/components/ui/status-chip";
import type { InvoiceStatus } from "@/lib/invoices";
import type { InvoiceSourceRef } from "@/lib/source-invoice";
import { useTransientNotice } from "@/lib/use-transient-notice";

type ViewProps = {
  source: InvoiceSourceRef;
  // What the dialog says the invoice is for ("ORD-000123"), and, for an order, what it comes to before any discount.
  reference: string;
  total?: string;
  // The live invoice made from this order or appointment, if there is one.
  invoice: { id: number; invoiceNo: string; status: InvoiceStatus } | null;
  // Whether an invoice could be made from it now (an order that is not Cancelled, an appointment that is Completed).
  canCreate: boolean;
  open: boolean;
  // The notice that says "Invoice created".
  notice: { message: string; visible: boolean };
  onOpen: () => void;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// The invoice control on an order's or an appointment's page, among the buttons of "What you can do" (Admin-v2-Core): "Create an invoice" while
// there is no invoice, and a link to the invoice with where it stands once there is one (one live invoice at a time: the API refuses a
// second). The part without hooks, so its handlers can be tested.
export function SourceInvoiceActionsView({ source, reference, total, invoice, canCreate, open, notice, onOpen, onClose, onSaved }: ViewProps) {
  if (!invoice && !canCreate && !notice.visible) return null;

  return (
    <>
      <Notice message={notice.message} visible={notice.visible} tone="app" placement="top-center" />
      {invoice ? (
        <Link href={`/admin/invoices/${invoice.id}`} className={`${MOVE_BUTTON.plain} flex items-center justify-between gap-3`}>
          <span>{`View invoice ${invoice.invoiceNo}`}</span>
          <StatusChip kind="invoice" status={invoice.status} size="sm" />
        </Link>
      ) : canCreate ? (
        <button type="button" onClick={onOpen} className={MOVE_BUTTON.plain}>
          Create an invoice
        </button>
      ) : null}
      {open ? <CreateInvoiceDialog source={source} reference={reference} total={total} onSaved={onSaved} onClose={onClose} /> : null}
    </>
  );
}

export function SourceInvoiceActions({ source, reference, total, invoice, canCreate }: Pick<ViewProps, "source" | "reference" | "total" | "invoice" | "canCreate">) {
  const [open, setOpen] = useState(false);
  const notice = useTransientNotice();

  return (
    <SourceInvoiceActionsView
      source={source}
      reference={reference}
      total={total}
      invoice={invoice}
      canCreate={canCreate}
      open={open}
      notice={{ message: notice.message, visible: notice.visible }}
      onOpen={() => setOpen(true)}
      onClose={() => setOpen(false)}
      onSaved={notice.show}
    />
  );
}
