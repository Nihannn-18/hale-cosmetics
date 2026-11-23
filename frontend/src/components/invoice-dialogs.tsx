"use client";

import { DialogShellV2, useSaveDialog, type Shell } from "@/components/save-dialog";
import { SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { colomboDate } from "@/lib/booking-time";
import {
  DONE,
  paymentErrorKey,
  paymentStart,
  PAYMENT_DIALOG,
  preparePayment,
  prepareVoid,
  sendPayment,
  sendVoid,
  VOID_DIALOG,
  VOID_WARNING,
  type PaymentBody,
  type PaymentField,
  type PaymentForm,
  type VoidBody,
  type VoidField,
  type VoidForm,
} from "@/lib/invoice-forms";

// The two dialogs of an invoice, in the board's words (Admin-v2-Billing): record a payment, and void the invoice. Each is a view (the fields and
// the dialog, without hooks, so its handlers can be tested) and a stateful dialog that sends the form.

// --- record a payment ------------------------------------------------------------------------------------------------

type PaymentViewProps = Shell<PaymentForm, PaymentField>;

// The board's four boxed fields in two columns: the amount received, the date, how, and the bank's reference. The amount starts as the whole
// balance, as the board pre-fills it. A payment above what is owed is the API's to refuse, and it says how much is owed (R4).
export function PaymentFields({ form, errors, onField }: Pick<PaymentViewProps, "form" | "errors" | "onField">) {
  return (
    <div className="grid gap-3.5 min-[420px]:grid-cols-2">
      <TextField
        boxed
        label="Amount received (Rs.)"
        name="amount"
        inputMode="decimal"
        autoComplete="off"
        value={form.amount}
        onChange={(event) => onField("amount", event.target.value)}
        hint="Less than the full amount makes it Partially paid."
        error={errors.amount}
      />
      <TextField boxed label="Date" name="date" type="date" value={form.date} onChange={(event) => onField("date", event.target.value)} error={errors.paidOn} />
      <SelectField boxed label="How" name="method" value={form.method} onChange={(event) => onField("method", event.target.value as PaymentForm["method"])} error={errors.method}>
        <option value="">Choose how it was paid</option>
        <option value="CASH">Cash</option>
        <option value="BANK_TRANSFER">Bank transfer</option>
      </SelectField>
      <TextField
        boxed
        label="Reference"
        name="reference"
        autoComplete="off"
        placeholder="Their transfer reference"
        value={form.reference}
        onChange={(event) => onField("reference", event.target.value)}
        error={errors.reference}
      />
    </div>
  );
}

export function PaymentDialogView(props: PaymentViewProps) {
  return (
    <DialogShellV2 words={PAYMENT_DIALOG} icon="card" busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <PaymentFields form={props.form} errors={props.errors} onField={props.onField} />
    </DialogShellV2>
  );
}

// --- void ------------------------------------------------------------------------------------------------------------

type VoidViewProps = Shell<VoidForm, VoidField>;

// The board's one field. The API requires the reason, so the label says so where the board says Optional.
export function VoidFields({ form, errors, onField }: Pick<VoidViewProps, "form" | "errors" | "onField">) {
  return (
    <TextAreaField
      boxed
      label="Why, for your own records (required)"
      name="reason"
      rows={3}
      value={form.reason}
      onChange={(event) => onField("reason", event.target.value)}
      error={errors.reason}
    />
  );
}

export function VoidDialogView(props: VoidViewProps) {
  return (
    <DialogShellV2 words={VOID_DIALOG} tone="clay" icon="cross" warn={VOID_WARNING} busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <VoidFields form={props.form} errors={props.errors} onField={props.onField} />
    </DialogShellV2>
  );
}

// --- the stateful dialogs --------------------------------------------------------------------------------------------

const today = () => colomboDate(new Date().toISOString());

// `onSaved` says what was done to the page's notice. After a save the page is asked for again, so the status, the balance and the
// history are what the API now says.
export function PaymentDialog({ invoiceId, balance, onSaved, onClose }: { invoiceId: number; balance: string; onSaved: (message: string) => void; onClose: () => void }) {
  const dialog = useSaveDialog<PaymentForm, PaymentField, PaymentBody>({
    start: () => paymentStart(balance, today()),
    prepare: (form) => preparePayment(form, today()),
    send: (body) => sendPayment(invoiceId, body),
    done: DONE.payment,
    notify: onSaved,
    errorKey: paymentErrorKey,
    onClose,
  });
  return <PaymentDialogView {...dialog} />;
}

export function VoidDialog({ invoiceId, onSaved, onClose }: { invoiceId: number; onSaved: (message: string) => void; onClose: () => void }) {
  const dialog = useSaveDialog<VoidForm, VoidField, VoidBody>({
    start: () => ({ reason: "" }),
    prepare: prepareVoid,
    send: (body) => sendVoid(invoiceId, body),
    done: DONE.void,
    notify: onSaved,
    errorKey: (field) => field,
    onClose,
  });
  return <VoidDialogView {...dialog} />;
}
