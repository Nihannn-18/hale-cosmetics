import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CreateInvoiceDialogView, CreateInvoiceFields } from "@/components/create-invoice-dialog";
import type { CreateForm } from "@/lib/source-invoice";
import { findAll } from "@/lib/test-tree";

const noop = () => {};
const shell = { error: null, busy: false, onField: noop, onConfirm: noop, onClose: noop };
const FORM: CreateForm = { discount: "" };

describe("CreateInvoiceDialogView", () => {
  const view = (overrides: Partial<Parameters<typeof CreateInvoiceDialogView>[0]> = {}) =>
    renderToStaticMarkup(<CreateInvoiceDialogView form={FORM} errors={{}} reference="ORD-000123" total="3650.00" {...shell} {...overrides} />);

  it("has the board's title, words, icon and buttons: a document icon, 'Create it' and 'Leave it'", () => {
    const html = view();

    expect(html).toContain("Create an invoice");
    expect(html).toContain("It starts unpaid; you record the payment when it arrives.");
    expect(html).toContain("M7 4.5h7l4 4v11H7z");
    expect(html).toContain(">Create it<");
    expect(html).toContain(">Leave it<");
    expect(html).not.toContain(">Cancel<");
  });

  it("is an ink button, because creating an invoice does not say no", () => {
    const html = view();

    expect(html).toMatch(/<button[^>]*bg-ink[^>]*>Create it</);
    expect(html).not.toContain("bg-clay\"");
  });

  it("shows what the invoice is for, what the order comes to and that it starts Unpaid (R4), and no invoice number it cannot know", () => {
    const html = view();

    expect(html).toMatch(/<dt[^>]*>For<\/dt><dd[^>]*font-ref[^>]*>ORD-000123<\/dd>/);
    expect(html).toMatch(/<dt[^>]*>Order total<\/dt><dd[^>]*font-semibold[^>]*>Rs\. 3,650<\/dd>/);
    expect(html).toMatch(/<dt[^>]*>Starting status<\/dt><dd[^>]*>[\s\S]*?bg-amber-tint[^>]*>Unpaid</);
    expect(html).not.toContain("Invoice number");
    expect(html).not.toMatch(/INV-\d|HC-\d/);
  });

  it("leaves the order total out for an appointment, which carries no price", () => {
    const html = view({ reference: "BKG-000017", total: undefined });

    expect(html).toContain("BKG-000017");
    expect(html).not.toContain("Order total");
  });

  it("has one field, the discount, and says it may be left empty", () => {
    const html = view();

    expect(html).toContain(">Discount (Rs.)<");
    expect(html.match(/<(input|select|textarea)\b/g)).toHaveLength(1);
    expect(html).toContain("Leave empty if there is no discount.");
    expect(html).toContain('inputMode="decimal"');
  });

  it("shows what was typed", () => {
    expect(view({ form: { discount: "750" } })).toMatch(/<input [^>]*name="discount"[^>]*value="750"/);
  });

  it("puts a problem by the discount, and the API's word for the whole form by the buttons", () => {
    expect(view({ errors: { discount: "Use at most 2 decimals." } })).toContain(">Use at most 2 decimals.<");
    expect(view({ error: "That order already has a live invoice: HC-0007." })).toContain("That order already has a live invoice: HC-0007.");
  });

  it("waits while the invoice is being made", () => {
    const html = view({ busy: true });

    expect(html).toContain("Saving…");
    expect(html).toContain("disabled");
  });
});

describe("CreateInvoiceFields", () => {
  it("tells the form what was typed", () => {
    const onField = vi.fn();
    const tree = CreateInvoiceFields({ form: FORM, errors: {}, onField });
    const field = findAll(tree, (element) => element.props.name === "discount");

    expect(field).toHaveLength(1);
    (field[0].props as { onChange: (event: { target: { value: string } }) => void }).onChange({ target: { value: "500" } });

    expect(onField).toHaveBeenCalledWith("discount", "500");
  });
});
