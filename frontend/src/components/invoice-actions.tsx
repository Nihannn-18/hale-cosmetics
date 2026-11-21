"use client";

import { useState } from "react";

import { dashboardButton, outlineButton } from "@/components/button-styles";
import { SavedNotice } from "@/components/form-controls";
import { PaymentDialog, VoidDialog } from "@/components/invoice-dialogs";
import { canRecordPayment, canVoid, pdfHref, type Invoice } from "@/lib/invoices";

export type InvoiceDialogKind = "payment" | "void";

type ViewProps = {
  invoice: Pick<Invoice, "id" | "invoiceNo" | "status" | "balance">;
  // The dialog that is open, if any.
  open: InvoiceDialogKind | null;
  // What the last dialog did ("Payment recorded"), as the design's dark toast.
  message: string | null;
  onOpen: (kind: InvoiceDialogKind) => void;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// Void is the design's clay outline. It is spelled out rather than built on the outline button, so that no two border colours
// fight over which one wins.
const VOID_BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-clay-500/45 px-5 text-[12px] uppercase tracking-[0.14em] text-clay-700 transition-colors duration-(--motion-micro) ease-hale hover:border-clay-500 disabled:opacity-60";

// The owner's buttons on an invoice: the design's Record payment (dark) and Void (a clay outline), and a link to the PDF, which the
// design lacks. The PDF opens in the browser's own viewer, which has Download and Print, so the page needs no print layout of its
// own. Only what could work is offered: nothing is paid on a paid or void invoice, and a void one cannot be voided again (the API
// decides, and refuses the rest). The part without hooks, so its handlers can be tested.
export function InvoiceActionsView({ invoice, open, message, onOpen, onClose, onSaved }: ViewProps) {
  return (
    <div>
      {message ? <SavedNotice>{message}</SavedNotice> : null}
      <div className="flex flex-wrap items-center gap-[10px]">
        <a href={pdfHref(invoice.id)} target="_blank" rel="noopener noreferrer" className={outlineButton}>
          View PDF
        </a>
        {canRecordPayment(invoice.status) ? (
          <button type="button" onClick={() => onOpen("payment")} className={dashboardButton}>
            Record payment
          </button>
        ) : null}
        {canVoid(invoice.status) ? (
          <button type="button" onClick={() => onOpen("void")} className={VOID_BUTTON}>
            Void
          </button>
        ) : null}
      </div>

      {open === "payment" ? <PaymentDialog invoiceId={invoice.id} balance={invoice.balance} onSaved={onSaved} onClose={onClose} /> : null}
      {open === "void" ? <VoidDialog invoiceId={invoice.id} onSaved={onSaved} onClose={onClose} /> : null}
    </div>
  );
}

export function InvoiceActions({ invoice }: Pick<ViewProps, "invoice">) {
  const [open, setOpen] = useState<InvoiceDialogKind | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <InvoiceActionsView
      invoice={invoice}
      open={open}
      message={message}
      onOpen={(kind) => {
        setMessage(null);
        setOpen(kind);
      }}
      onClose={() => setOpen(null)}
      onSaved={setMessage}
    />
  );
}
