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
    renderToStaticMarkup(<CreateInvoiceDialogView form={FORM} errors={{}} {...shell} {...overrides} />);

  it("has a title, words about what is copied, and the design's button", () => {
    const html = view();

    expect(html).toContain("Create an invoice");
    expect(html).toContain("The invoice copies the lines and prices as they are now");
    expect(html).toContain(">Create invoice<");
    expect(html).toContain(">Cancel<");
  });

  it("is a dark button, as the design's Create invoice is", () => {
    const html = view();

    expect(html).toMatch(/bg-espresso-900[^>]*>Create invoice</);
    expect(html).not.toContain("bg-clay-500");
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
