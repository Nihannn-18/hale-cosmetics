import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CreateInvoiceDialog } from "@/components/create-invoice-dialog";
import { SourceInvoiceActionsView } from "@/components/source-invoice-actions";
import { findAll } from "@/lib/test-tree";

type Props = Parameters<typeof SourceInvoiceActionsView>[0];

function props(overrides: Partial<Props> = {}): Props {
  return {
    source: { type: "ORDER", id: 55 },
    invoice: null,
    canCreate: true,
    open: false,
    message: null,
    onOpen: () => {},
    onClose: () => {},
    onSaved: () => {},
    ...overrides,
  };
}

const html = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<SourceInvoiceActionsView {...props(overrides)} />);

// The invoice control on an order's or an appointment's page: the design's dark Create invoice button when there is none, and a
// link to the one that is there when there is.
describe("SourceInvoiceActionsView with no invoice", () => {
  it("offers the design's Create invoice button, dark", () => {
    const shown = html();

    expect(shown).toMatch(/<button [^>]*type="button"[^>]*>Create invoice<\/button>/);
    expect(shown).toMatch(/bg-espresso-900[^>]*>Create invoice</);
  });

  it("offers nothing when an invoice cannot be made (a cancelled order, an appointment not yet completed)", () => {
    const shown = html({ canCreate: false });

    expect(shown).not.toContain("Create invoice");
    expect(shown).not.toContain("View invoice");
    expect(shown, "not even an empty box that would leave a gap").toBe("");
  });

  it("opens the dialog when the button is pressed", () => {
    const onOpen = vi.fn();
    const tree = SourceInvoiceActionsView(props({ onOpen }));
    const button = findAll(tree, (element) => element.type === "button" && element.props.children === "Create invoice");

    expect(button).toHaveLength(1);
    (button[0].props.onClick as () => void)();

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe("SourceInvoiceActionsView with an invoice", () => {
  const invoice = { id: 8, invoiceNo: "HC-0008", status: "PARTIALLY_PAID" as const };

  it("links to the invoice, by its number", () => {
    expect(html({ invoice })).toMatch(/<a [^>]*href="\/admin\/invoices\/8"[^>]*>View invoice HC-0008</);
  });

  it("shows where the invoice stands", () => {
    expect(html({ invoice })).toContain(">Partially paid<");
    expect(html({ invoice: { ...invoice, status: "PAID" } })).toContain(">Paid<");
  });

  it("offers no second invoice, even when one could be made", () => {
    const shown = html({ invoice, canCreate: true });

    expect(shown).not.toContain("Create invoice");
  });

  it("is an outline, not the dark button", () => {
    expect(html({ invoice })).toMatch(/border-espresso-900\/30[^>]*>View invoice HC-0008</);
  });
});

describe("SourceInvoiceActionsView dialog and notice", () => {
  const dialogs = (tree: ReturnType<typeof SourceInvoiceActionsView>) => findAll(tree, (element) => element.type === CreateInvoiceDialog);

  it("shows no dialog until the button is pressed", () => {
    expect(dialogs(SourceInvoiceActionsView(props()))).toHaveLength(0);
  });

  it("shows the dialog for this order, closing and reporting through the handlers it is given", () => {
    const onClose = vi.fn();
    const onSaved = vi.fn();
    const found = dialogs(SourceInvoiceActionsView(props({ open: true, onClose, onSaved })));

    expect(found).toHaveLength(1);
    const dialog = found[0].props as { source: unknown; onClose: () => void; onSaved: (message: string) => void };
    expect(dialog.source).toEqual({ type: "ORDER", id: 55 });
    dialog.onClose();
    dialog.onSaved("Invoice created");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSaved).toHaveBeenCalledWith("Invoice created");
  });

  it("shows the dialog for an appointment", () => {
    const found = dialogs(SourceInvoiceActionsView(props({ open: true, source: { type: "APPOINTMENT", id: 17 } })));

    expect((found[0].props as { source: unknown }).source).toEqual({ type: "APPOINTMENT", id: 17 });
  });

  it("says what was done, as the design's dark toast, and nothing when nothing was", () => {
    expect(html({ message: "Invoice created" })).toMatch(/<p [^>]*role="status"[^>]*>Invoice created<\/p>/);
    expect(html()).not.toContain('role="status"');
  });

  it("still says it was done once the invoice is there and the button has given way to the link", () => {
    const shown = html({ message: "Invoice created", invoice: { id: 9, invoiceNo: "HC-0009", status: "UNPAID" } });

    expect(shown).toContain("Invoice created");
    expect(shown).toContain("View invoice HC-0009");
  });
});
