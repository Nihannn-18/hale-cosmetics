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

describe("PaymentDialogView", () => {
  const view = (overrides: Partial<Parameters<typeof PaymentDialogView>[0]> = {}) =>
    renderToStaticMarkup(<PaymentDialogView form={PAYMENT} errors={{}} {...shell} {...overrides} />);

  it("has the design's title, words and button", () => {
    const html = view();

    expect(html).toContain("Record a payment");
    expect(html).toContain("Payments are recorded against the invoice. The document itself is unchanged.");
    expect(html).toContain(">Record payment<");
    expect(html).toContain(">Cancel<");
  });

  it("is a dark button, not the clay of a move that says no", () => {
    const html = view();

    expect(html).toMatch(/bg-espresso-900[^>]*>Record payment</);
    expect(html).not.toContain("bg-clay-500");
  });

  it("has the design's three fields, Amount, Method and Date, then the bank's reference", () => {
    const html = view();

    const labels = ["Amount (Rs.)", "Method", "Date", "Reference (optional)"].map((label) => html.indexOf(`>${label}<`));
    expect(labels.every((position) => position > -1)).toBe(true);
    expect([...labels].sort((a, b) => a - b)).toEqual(labels);
    expect(controls(html)).toBe(4);
  });

  it("shows what the form holds: the balance, the way, the date", () => {
    const html = view();

    // The attributes of the input with this name, in whatever order they come.
    const tag = (name: string) => html.match(new RegExp(`<input [^>]*name="${name}"[^>]*>`))?.[0] ?? "";
    expect(tag("amount")).toContain('value="7950"');
    expect(tag("date")).toContain('type="date"');
    expect(tag("date")).toContain('value="2026-11-19"');
    expect(html).toContain('<option value="CASH" selected="">Cash</option>');
    expect(html).toContain('<option value="BANK_TRANSFER">Bank transfer</option>');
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

  it("says the API's word for the whole form when no field is to blame", () => {
    expect(view({ error: "A void invoice accepts no payments." })).toContain("A void invoice accepts no payments.");
  });

  it("waits while the payment is being sent", () => {
    const html = view({ busy: true });

    expect(html).toContain("Saving…");
    expect(html).toContain("disabled");
  });
});

describe("PaymentFields", () => {
  const fields = () => PaymentFields({ form: PAYMENT, errors: {}, onField: onField });
  const onField = vi.fn();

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

  it("helps with the amount and the reference", () => {
    const html = renderToStaticMarkup(<PaymentFields form={PAYMENT} errors={{}} onField={noop} />);

    expect(html).toContain("inputMode=\"decimal\"");
    expect(html).toContain("The bank&#x27;s reference for a transfer");
  });
});

describe("VoidDialogView", () => {
  const view = (overrides: Partial<Parameters<typeof VoidDialogView>[0]> = {}) =>
    renderToStaticMarkup(<VoidDialogView form={VOID} errors={{}} {...shell} {...overrides} />);

  it("has the design's title, words and button", () => {
    const html = view();

    expect(html).toContain("Void this invoice");
    expect(html).toContain("A voided invoice is kept and clearly marked Void. Recorded payments stay on the record. A reason is required.");
    expect(html).toContain(">Void invoice<");
    expect(html).toContain(">Cancel<");
  });

  it("draws the button clay, as the design does for a move that says no", () => {
    expect(view()).toMatch(/bg-clay-500[^>]*>Void invoice</);
  });

  it("has one field, the design's Reason (required)", () => {
    const html = view();

    expect(html).toContain(">Reason (required)<");
    expect(controls(html)).toBe(1);
    expect(html).toMatch(/<textarea [^>]*name="reason"/);
  });

  it("puts a problem by the reason, and the API's word for the whole form by the buttons", () => {
    expect(view({ errors: { reason: "Say why the invoice is being voided." } })).toContain(">Say why the invoice is being voided.<");
    expect(view({ error: "That invoice is already void." })).toContain("That invoice is already void.");
  });

  it("warns, quietly, that it cannot be undone", () => {
    expect(view()).toContain("This cannot be undone.");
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
