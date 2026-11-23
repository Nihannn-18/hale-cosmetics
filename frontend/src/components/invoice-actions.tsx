"use client";

import { useState } from "react";

import { MOVE_BUTTON } from "@/components/admin-buttons";
import { PaymentDialog, VoidDialog } from "@/components/invoice-dialogs";
import { Notice } from "@/components/ui/notice";
import { canRecordPayment, canVoid, pdfHref, type Invoice } from "@/lib/invoices";
import { useTransientNotice } from "@/lib/use-transient-notice";

export type InvoiceDialogKind = "payment" | "void";

type ViewProps = {
  invoice: Pick<Invoice, "id" | "invoiceNo" | "status" | "balance" | "voidedReason">;
  // The dialog that is open, if any.
  open: InvoiceDialogKind | null;
  // The notice that says what the last dialog did ("Payment recorded").
  notice: { message: string; visible: boolean };
  onOpen: (kind: InvoiceDialogKind) => void;
  onClose: () => void;
  onSaved: (message: string) => void;
};

// The owner's buttons on an invoice (the "What you can do" card of Admin-v2-Billing): Record a payment (dark) and Void this invoice, and View PDF,
// which the board lacks. The PDF opens in the browser's own viewer, which has Download and Print, so the page needs no print layout of its own.
// Only what could work is offered: nothing is paid on a paid or void invoice, and a void one cannot be voided again (the API decides, and
// refuses the rest). A void invoice says so, and why. The small print is the board's, without its claim that the owner approved the PDF
// (only the owner can say that). The part without hooks, so its handlers can be tested.
export function InvoiceActionsView({ invoice, open, notice, onOpen, onClose, onSaved }: ViewProps) {
  return (
    <div>
      <Notice message={notice.message} visible={notice.visible} tone="app" placement="top-center" />
      <div className="flex flex-col gap-2.5">
        {canRecordPayment(invoice.status) ? (
          <button type="button" onClick={() => onOpen("payment")} className={MOVE_BUTTON.primary}>
            Record a payment
          </button>
        ) : null}
        <a href={pdfHref(invoice.id)} target="_blank" rel="noopener noreferrer" className={MOVE_BUTTON.plain + " flex items-center"}>
          View PDF
        </a>
        {canVoid(invoice.status) ? (
          <button type="button" onClick={() => onOpen("void")} className={MOVE_BUTTON.plain}>
            Void this invoice
          </button>
        ) : (
          <div className="rounded-card bg-clay-tint px-4 py-3.5 text-[14px] leading-[22px] text-ink-2">
            This invoice is void. It stays in the list so the numbering has no gaps, and nothing can be recorded against it.
            {invoice.voidedReason ? <div className="mt-2 whitespace-pre-line text-ink-3">{`Why: ${invoice.voidedReason}`}</div> : null}
          </div>
        )}
      </div>
      <p className="mt-4 text-[13px] leading-5 text-ink-3">View PDF opens the printed A4 invoice, which your browser can print or download. Nothing here changes how it looks.</p>

      {open === "payment" ? <PaymentDialog invoiceId={invoice.id} balance={invoice.balance} onSaved={onSaved} onClose={onClose} /> : null}
      {open === "void" ? <VoidDialog invoiceId={invoice.id} onSaved={onSaved} onClose={onClose} /> : null}
    </div>
  );
}

export function InvoiceActions({ invoice }: Pick<ViewProps, "invoice">) {
  const [open, setOpen] = useState<InvoiceDialogKind | null>(null);
  const notice = useTransientNotice();

  return (
    <InvoiceActionsView
      invoice={invoice}
      open={open}
      notice={{ message: notice.message, visible: notice.visible }}
      onOpen={setOpen}
      onClose={() => setOpen(null)}
      onSaved={notice.show}
    />
  );
}
