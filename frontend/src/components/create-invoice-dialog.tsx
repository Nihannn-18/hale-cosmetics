"use client";

import { DialogShellV2, useSaveDialog, type Shell } from "@/components/save-dialog";
import { TextField } from "@/components/ui/fields";
import { StatusChip } from "@/components/ui/status-chip";
import { formatPrice } from "@/lib/money";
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

type ViewProps = Shell<CreateForm, CreateField> & {
  // What the invoice is for ("ORD-000123") and, for an order, what it comes to before any discount.
  reference: string;
  total?: string;
};

// What the invoice will be, in the board's box (Admin-v2-Billing, "Create an invoice"): what it is for, what it comes to, and that it starts
// Unpaid (R4: an invoice is not a payment). The board also shows the invoice's number; it is given by the database when the invoice is
// saved and never reused, so the page cannot know it yet and does not make one up.
function Summary({ reference, total }: { reference: string; total?: string }) {
  return (
    <div className="rounded-card border border-line-1 bg-paper/70 px-4 py-3.5">
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 text-[14px] leading-[22px]">
        <dt className="text-ink-3">For</dt>
        <dd className="text-right font-ref">{reference}</dd>
        {total ? (
          <>
            <dt className="text-ink-3">Order total</dt>
            <dd className="text-right font-semibold">{formatPrice(total)}</dd>
          </>
        ) : null}
        <dt className="text-ink-3">Starting status</dt>
        <dd className="flex justify-end">
          <StatusChip kind="invoice" status="UNPAID" size="sm" />
        </dd>
      </dl>
    </div>
  );
}

// The one thing to choose when an invoice is made: a discount, if there is one. The board's Create an invoice makes the invoice at once,
// but the invoice (and the printed one) has a discount, and without this field it could never be set.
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
    <DialogShellV2 words={CREATE_DIALOG} icon="doc" busy={props.busy} error={props.error} onConfirm={props.onConfirm} onClose={props.onClose}>
      <Summary reference={props.reference} total={props.total} />
      <CreateInvoiceFields form={props.form} errors={props.errors} onField={props.onField} />
    </DialogShellV2>
  );
}

// `onSaved` says "Invoice created" to the page's notice. After the save the page is asked for again, so the button gives way to
// a link to the invoice that was made.
export function CreateInvoiceDialog({
  source,
  reference,
  total,
  onSaved,
  onClose,
}: {
  source: InvoiceSourceRef;
  reference: string;
  total?: string;
  onSaved: (message: string) => void;
  onClose: () => void;
}) {
  const dialog = useSaveDialog<CreateForm, CreateField, CreateBody>({
    start: () => ({ discount: "" }),
    prepare: (form) => prepareCreate(form, source),
    send: (body) => sendCreate(body),
    done: DONE,
    notify: onSaved,
    errorKey: (field) => field,
    onClose,
  });
  return <CreateInvoiceDialogView {...dialog} reference={reference} total={total} />;
}
