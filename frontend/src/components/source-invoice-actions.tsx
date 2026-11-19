"use client";

import Link from "next/link";
import { useState } from "react";

import { dashboardButton, outlineButton } from "@/components/button-styles";
import { CreateInvoiceDialog } from "@/components/create-invoice-dialog";
import { SavedNotice } from "@/components/form-controls";
import { InvoiceStatusBadge } from "@/components/invoice-status-badge";
import type { InvoiceStatus } from "@/lib/invoices";
import type { InvoiceSourceRef } from "@/lib/source-invoice";

type ViewProps = {
  source: InvoiceSourceRef;
  // The live invoice made from this order or appointment, if there is one.
  invoice: { id: number; invoiceNo: string; status: InvoiceStatus } | null;
  // Whether an invoice could be made from it now (an order that is not Cancelled, an appointment that is Completed).
  canCreate: boolean;
  open: boolean;
  // What the last dialog did ("Invoice created"), as the design's dark toast.
  message: string | null;
  onOpen: () => void;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// The invoice control on an order's or an appointment's page: the design's dark Create invoice button while there is no invoice,
// and a link to the invoice, with where it stands, once there is one (one live invoice at a time: the API refuses a second). The part
// without hooks, so its handlers can be tested.
export function SourceInvoiceActionsView({ source, invoice, canCreate, open, message, onOpen, onClose, onSaved }: ViewProps) {
  if (!invoice && !canCreate && !message) return null;

  return (
    <div className="mt-4">
      {message ? <SavedNotice>{message}</SavedNotice> : null}
      <div className="flex flex-wrap items-center gap-[10px]">
        {invoice ? (
          <>
            <Link href={`/admin/invoices/${invoice.id}`} className={outlineButton}>
              {`View invoice ${invoice.invoiceNo}`}
            </Link>
            <InvoiceStatusBadge status={invoice.status} />
          </>
        ) : canCreate ? (
          <button type="button" onClick={onOpen} className={dashboardButton}>
            Create invoice
          </button>
        ) : null}
      </div>
      {open ? <CreateInvoiceDialog source={source} onSaved={onSaved} onClose={onClose} /> : null}
    </div>
  );
}

export function SourceInvoiceActions({ source, invoice, canCreate }: Pick<ViewProps, "source" | "invoice" | "canCreate">) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <SourceInvoiceActionsView
      source={source}
      invoice={invoice}
      canCreate={canCreate}
      open={open}
      message={message}
      onOpen={() => {
        setMessage(null);
        setOpen(true);
      }}
      onClose={() => setOpen(false)}
      onSaved={setMessage}
    />
  );
}
