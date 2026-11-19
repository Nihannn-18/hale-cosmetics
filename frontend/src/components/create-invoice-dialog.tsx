"use client";

import { DialogShell, useSaveDialog, type Shell } from "@/components/save-dialog";
import { TextField } from "@/components/text-field";
import {
  CREATE_DIALOG,
  DONE,
  prepareCreate,
  sendCreate,
  type CreateBody,
  type CreateField,
  type CreateForm,
  type InvoiceSourceRef,
} from "@/lib/source-invoice";

type ViewProps = Shell<CreateForm, CreateField>;

// The one thing to choose when an invoice is made: a discount, if there is one. The design's Create invoice makes the invoice at
// once, but the invoice (and the printed one) has a discount, and without this field it could never be set.
export function CreateInvoiceFields({ form, errors, onField }: Pick<ViewProps, "form" | "errors" | "onField">) {
  return (
    <TextField
      label="Discount (Rs.)"
      name="discount"
      inputMode="decimal"
      autoComplete="off"
      value={form.discount}
      onChange={(event) => onField("discount", event.target.value)}
      hint="Leave empty if there is no discount."
      error={errors.discount}
    />
  );
}

export function CreateInvoiceDialogView(props: ViewProps) {
  return (
    <DialogShell words={CREATE_DIALOG} busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <CreateInvoiceFields form={props.form} errors={props.errors} onField={props.onField} />
    </DialogShell>
  );
}

// `onSaved` says "Invoice created" to the page's notice. After the save the page is asked for again, so the button gives way to
// a link to the invoice that was made.
export function CreateInvoiceDialog({ source, onSaved, onClose }: { source: InvoiceSourceRef; onSaved: (message: string) => void; onClose: () => void }) {
  const dialog = useSaveDialog<CreateForm, CreateField, CreateBody>({
    start: () => ({ discount: "" }),
    prepare: (form) => prepareCreate(form, source),
    send: (body) => sendCreate(body),
    done: DONE,
    notify: onSaved,
    errorKey: (field) => field,
    onClose,
  });
  return <CreateInvoiceDialogView {...dialog} />;
}
