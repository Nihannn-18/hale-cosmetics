import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { PaymentDialogView, PaymentFields, VoidDialogView, VoidFields } from "@/components/invoice-dialogs";
import type { PaymentForm, VoidForm } from "@/lib/invoice-forms";
import { findAll } from "@/lib/test-tree";

const noop = () => {};
const shell = { error: null, busy: false, onField: noop, onConfirm: noop, onClose: noop };

const PAYMENT: PaymentForm = { amount: "7950", method: "CASH", date: "2026-11-19", reference: "" };
const VOID: VoidForm = { reason: "" };

// The element that holds a field, found by its name, so a test can type into it the way a browser would.
function field(tree: ReturnType<typeof PaymentFields>, name: string) {
  const found = findAll(tree, (element) => element.props.name === name);
  expect(found, `a field named ${name}`).toHaveLength(1);
  return found[0].props as { onChange: (event: { target: { value: string } }) => void };
}

const controls = (html: string) => (html.match(/<(input|select|textarea)\b/g) ?? []).length;
const button = (html: string, text: string) => html.match(new RegExp(`<button [^>]*>${text}<`))?.[0] ?? "";

// The two dialogs of an invoice (Admin-v2-Billing): Record a payment and Void this invoice.
describe("PaymentDialogView", () => {
  const view = (overrides: Partial<Parameters<typeof PaymentDialogView>[0]> = {}) =>
    renderToStaticMarkup(<PaymentDialogView form={PAYMENT} errors={{}} {...shell} {...overrides} />);

  it("has the board's title, words, card icon and buttons: 'Record it' and 'Leave it'", () => {
    const html = view();

    expect(html).toContain("Record a payment");
    expect(html).toContain("This is money you have already received. Recording it moves the invoice to Partially paid or Paid. The document itself is unchanged.");
    expect(html).toContain("M4.5 8h15v9h-15z");
    expect(html).toContain(">Record it<");
    expect(html).toContain(">Leave it<");
    expect(html).not.toContain(">Cancel<");
  });

  it("is an ink button and an ink icon, not the clay of a move that says no", () => {
    const html = view();

    expect(button(html, "Record it")).toContain("bg-ink");
    expect(html).not.toContain("bg-clay");
  });

  it("has the board's four fields in its order: the amount received, the date, how, and the reference", () => {
    const html = view();
    const labels = ["Amount received (Rs.)", "Date", "How", "Reference"].map((label) => html.indexOf(`>${label}<`));

    expect(labels.every((position) => position > -1)).toBe(true);
    expect([...labels].sort((a, b) => a - b)).toEqual(labels);
    expect(controls(html)).toBe(4);
  });

  it("draws the four fields as the board's boxed 42 px inputs, which the other dialogs' underlined fields are not", () => {
    const html = view();

    expect(html.match(/h-\[42px\]/g)?.length).toBeGreaterThanOrEqual(4);
    expect(html).toContain("rounded-card border bg-paper/72");
    expect(html).not.toContain("field-line");
  });

  it("sits the fields in two columns, one when the dialog is narrow", () => {
    expect(view()).toContain("grid gap-3.5 min-[420px]:grid-cols-2");
  });

  it("says under the amount what less than the full amount does, as the board does", () => {
    expect(view()).toContain("Less than the full amount makes it Partially paid.");
  });

  it("shows what the form holds: the balance, the date, the way", () => {
    const html = view();
    const tag = (name: string) => html.match(new RegExp(`<input [^>]*name="${name}"[^>]*>`))?.[0] ?? "";

    expect(tag("amount")).toContain('value="7950"');
    expect(tag("amount")).toContain('inputMode="decimal"');
    expect(tag("date")).toContain('type="date"');
    expect(tag("date")).toContain('value="2026-11-19"');
    expect(html).toContain('<option value="CASH" selected="">Cash</option>');
    expect(html).toContain('<option value="BANK_TRANSFER">Bank transfer</option>');
    expect(tag("reference")).toContain('placeholder="Their transfer reference"');
  });

  it("shows the bank transfer when that is what the form holds", () => {
    expect(view({ form: { ...PAYMENT, method: "BANK_TRANSFER" } })).toContain('<option value="BANK_TRANSFER" selected="">Bank transfer</option>');
  });

  it("asks to choose a way when none is chosen", () => {
    expect(view({ form: { ...PAYMENT, method: "" } })).toContain('<option value="" selected="">Choose how it was paid</option>');
  });

  it("puts each problem by its own field", () => {
    const html = view({ errors: { amount: "Enter the amount.", method: "Choose how it was paid.", paidOn: "Choose the date.", reference: "Use 100 characters or fewer." } });

    for (const message of ["Enter the amount.", "Choose how it was paid.", "Choose the date.", "Use 100 characters or fewer."]) {
      expect(html).toContain(`>${message}<`);
    }
    expect(html.match(/role="alert"/g)).toHaveLength(4);
  });

  it("says the API's word for the whole form when no field is to blame, such as more than is owed (rule R4)", () => {
    const html = view({ error: "The payment is more than the balance: 4700.00 is still owed." });

    expect(html).toMatch(/<p[^>]*role="alert"[^>]*>The payment is more than the balance: 4700\.00 is still owed\.</);
  });

  it("waits while the payment is being sent", () => {
    const html = view({ busy: true });

    expect(html).toContain("Saving…");
    expect(html).toContain('aria-busy="true"');
    expect(button(html, "Leave it")).toContain("disabled");
  });

  it("does the move on Record it and backs out on Leave it, through the handlers it is given", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const tree = PaymentDialogView({ form: PAYMENT, errors: {}, ...shell, onConfirm, onClose });
    const dialog = findAll(tree, (element) => (element.props.words as { confirmLabel?: string } | undefined)?.confirmLabel === "Record it")[0].props as { onConfirm: () => void; onClose: () => void };

    dialog.onConfirm();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    dialog.onClose();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("PaymentFields", () => {
  const onField = vi.fn();
  const fields = () => PaymentFields({ form: PAYMENT, errors: {}, onField });

  it("tells the form what was typed in each field", () => {
    onField.mockClear();
    const tree = fields();

    field(tree, "amount").onChange({ target: { value: "500" } });
    field(tree, "method").onChange({ target: { value: "BANK_TRANSFER" } });
    field(tree, "date").onChange({ target: { value: "2026-11-01" } });
    field(tree, "reference").onChange({ target: { value: "TXN-1" } });

    expect(onField.mock.calls).toEqual([
      ["amount", "500"],
      ["method", "BANK_TRANSFER"],
      ["date", "2026-11-01"],
      ["reference", "TXN-1"],
    ]);
  });
});

describe("VoidDialogView", () => {
  const view = (overrides: Partial<Parameters<typeof VoidDialogView>[0]> = {}) =>
    renderToStaticMarkup(<VoidDialogView form={VOID} errors={{}} {...shell} {...overrides} />);

  it("has the board's title, words, cross icon and buttons: 'Void it' and 'Leave it'", () => {
    const html = view();

    expect(html).toContain("Void this invoice");
    expect(html).toContain("Use this for an invoice raised in error, or for an order that was cancelled. Recorded payments stay on the record.");
    expect(html).toContain("M6 6 18 18");
    expect(html).toContain(">Void it<");
    expect(html).toContain(">Leave it<");
  });

  it("draws the move and the icon clay, as the board does for a move that says no", () => {
    const html = view();

    expect(button(html, "Void it")).toContain("bg-clay text-paper");
    expect(html).toMatch(/<span class="[^"]*bg-clay[^"]*">/);
  });

  it("warns, in a clay box, that voiding cannot be undone and what stays", () => {
    const html = view();

    expect(html).toMatch(
      /<div class="[^"]*bg-clay-tint[^"]*text-clay[^"]*">Voiding cannot be undone\. The invoice stays in the list with a Void chip so the numbering has no gaps, and no payment can be recorded against it afterwards\.<\/div>/,
    );
  });

  it("draws the reason as the board's boxed field, 72 percent white on the glass", () => {
    const html = view();

    expect(html).toContain("rounded-card border bg-paper/72 px-3 py-2.5");
    expect(html).not.toContain("field-line");
  });

  it("has one field, the reason, and says it is required where the board says Optional, because the API requires it", () => {
    const html = view();

    expect(html).toContain(">Why, for your own records (required)<");
    expect(html).not.toContain("Optional");
    expect(controls(html)).toBe(1);
    expect(html).toMatch(/<textarea [^>]*name="reason"/);
  });

  it("puts a problem by the reason, and the API's word for the whole form by the buttons", () => {
    expect(view({ errors: { reason: "Say why the invoice is being voided." } })).toContain(">Say why the invoice is being voided.<");
    expect(view({ error: "That invoice is already void." })).toMatch(/<p[^>]*role="alert"[^>]*>That invoice is already void\.</);
  });
});

describe("VoidDialogView, its handlers", () => {
  it("does the move on Void it and backs out on Leave it, through the handlers it is given", () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const tree = VoidDialogView({ form: VOID, errors: {}, ...shell, onConfirm, onClose });
    const dialog = findAll(tree, (element) => (element.props.words as { confirmLabel?: string } | undefined)?.confirmLabel === "Void it")[0].props as { onConfirm: () => void; onClose: () => void };

    dialog.onConfirm();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    dialog.onClose();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("VoidFields", () => {
  it("tells the form what was typed", () => {
    const onField = vi.fn();
    const tree = VoidFields({ form: VOID, errors: {}, onField });

    field(tree as ReturnType<typeof PaymentFields>, "reason").onChange({ target: { value: "Wrong order" } });

    expect(onField).toHaveBeenCalledWith("reason", "Wrong order");
  });
});
