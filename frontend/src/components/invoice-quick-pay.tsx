"use client";

import { useState } from "react";

import { ROW_BUTTON } from "@/components/admin-buttons";
import { PaymentDialog } from "@/components/invoice-dialogs";
import { useQuickNotice } from "@/components/quick-actions";

// "Record a payment" from an invoice's row (decided with the developer on 2026-11-23): the same words and the same dialog as on the invoice's
// own page, starting from the balance, so nothing is recorded without the amount, the date and how it was paid being seen (R4: only a payment the
// owner records changes the status). It is drawn only for an invoice that is owed on, which the page decides from the API's status. The
// dialog asks the page again after it saves, so the row shows the new status and balance.
type ViewProps = { invoiceNo: string; open: boolean; id: number; balance: string; onOpen: () => void; onSaved: (message: string) => void; onClose: () => void };

export function InvoiceQuickPayView({ invoiceNo, open, id, balance, onOpen, onSaved, onClose }: ViewProps) {
  return (
    <span className="relative z-10 inline-flex">
      <button type="button" aria-label={`Record a payment, ${invoiceNo}`} onClick={onOpen} className={ROW_BUTTON}>
        Record a payment
      </button>
      {open ? <PaymentDialog invoiceId={id} balance={balance} onSaved={onSaved} onClose={onClose} /> : null}
    </span>
  );
}

export function InvoiceQuickPay({ id, invoiceNo, balance }: { id: number; invoiceNo: string; balance: string }) {
  const show = useQuickNotice();
  const [open, setOpen] = useState(false);

  return (
    <InvoiceQuickPayView
      invoiceNo={invoiceNo}
      open={open}
      id={id}
      balance={balance}
      onOpen={() => setOpen(true)}
      onSaved={show}
      onClose={() => setOpen(false)}
    />
  );
}
