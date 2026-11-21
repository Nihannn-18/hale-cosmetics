"use client";

import { SelectField, TextAreaField } from "@/components/form-controls";
import { DialogShell, useSaveDialog, type Shell } from "@/components/save-dialog";
import { TextField } from "@/components/text-field";
import { colomboDate } from "@/lib/booking-time";
import {
  DONE,
  paymentStart,
  PAYMENT_DIALOG,
  preparePayment,
  prepareVoid,
  sendPayment,
  sendVoid,
  VOID_DIALOG,
  type PaymentBody,
  type PaymentField,
  type PaymentForm,
  type VoidBody,
  type VoidField,
  type VoidForm,
} from "@/lib/invoice-forms";

// The two dialogs of an invoice, in the design's words: record a payment, and void the invoice. Each is a view (the fields and
// the dialog, without hooks, so its handlers can be tested) and a stateful dialog that sends the form.

// --- record a payment ------------------------------------------------------------------------------------------------

type PaymentViewProps = Shell<PaymentForm, PaymentField>;

// The design's three fields, Amount, Method and Date, then the bank's reference (not in the design: a transfer is recognised by it).
// The amount starts as the whole balance, as the design pre-fills it.
export function PaymentFields({ form, errors, onField }: Pick<PaymentViewProps, "form" | "errors" | "onField">) {
  return (
    <>
      <TextField
        label="Amount (Rs.)"
        name="amount"
        inputMode="decimal"
        autoComplete="off"
        value={form.amount}
        onChange={(event) => onField("amount", event.target.value)}
        error={errors.amount}
      />
      <SelectField label="Method" name="method" value={form.method} onChange={(event) => onField("method", event.target.value as PaymentForm["method"])} error={errors.method}>
        <option value="">Choose how it was paid</option>
        <option value="CASH">Cash</option>
        <option value="BANK_TRANSFER">Bank transfer</option>
      </SelectField>
      <TextField label="Date" name="date" type="date" value={form.date} onChange={(event) => onField("date", event.target.value)} error={errors.paidOn} />
      <TextField
        label="Reference (optional)"
        name="reference"
        autoComplete="off"
        value={form.reference}
        onChange={(event) => onField("reference", event.target.value)}
        hint="The bank's reference for a transfer"
        error={errors.reference}
      />
    </>
  );
}

export function PaymentDialogView(props: PaymentViewProps) {
  return (
    <DialogShell words={PAYMENT_DIALOG} busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <PaymentFields form={props.form} errors={props.errors} onField={props.onField} />
    </DialogShell>
  );
}

// --- void ------------------------------------------------------------------------------------------------------------

type VoidViewProps = Shell<VoidForm, VoidField>;

// The design's one field. Voiding cannot be undone, which the design's words do not say, so the field does.
export function VoidFields({ form, errors, onField }: Pick<VoidViewProps, "form" | "errors" | "onField">) {
  return (
    <TextAreaField
      label="Reason (required)"
      name="reason"
      rows={3}
      value={form.reason}
      onChange={(event) => onField("reason", event.target.value)}
      hint="This cannot be undone."
      error={errors.reason}
    />
  );
}

export function VoidDialogView(props: VoidViewProps) {
  return (
    <DialogShell words={VOID_DIALOG} tone="clay" busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <VoidFields form={props.form} errors={props.errors} onField={props.onField} />
    </DialogShell>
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
    errorKey: (field) => (field === "date" ? "paidOn" : field),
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
