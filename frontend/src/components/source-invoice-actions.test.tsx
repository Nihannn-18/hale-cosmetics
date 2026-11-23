import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CreateInvoiceDialog } from "@/components/create-invoice-dialog";
import { SourceInvoiceActionsView } from "@/components/source-invoice-actions";
import { findAll } from "@/lib/test-tree";

type Props = Parameters<typeof SourceInvoiceActionsView>[0];

function props(overrides: Partial<Props> = {}): Props {
  return {
    source: { type: "ORDER", id: 55 },
    reference: "ORD-000055",
    total: "3650.00",
    invoice: null,
    canCreate: true,
    open: false,
    notice: { message: "", visible: false },
    onOpen: () => {},
    onClose: () => {},
    onSaved: () => {},
    ...overrides,
  };
}

const html = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<SourceInvoiceActionsView {...props(overrides)} />);

// The invoice control among the buttons of "What you can do" (Admin-v2-Core): "Create an invoice" when there is none, and a link to the one
// that is there when there is.
describe("SourceInvoiceActionsView with no invoice", () => {
  it("offers the board's Create an invoice, as a white pill with a hairline like the other moves", () => {
    const shown = html();

    expect(shown).toMatch(/<button [^>]*type="button"[^>]*>Create an invoice<\/button>/);
    expect(shown).toMatch(/<button [^>]*class="[^"]*border border-line-1 bg-paper[^"]*h-action w-full|<button [^>]*class="[^"]*h-action w-full[^"]*border border-line-1/);
  });

  it("offers nothing when an invoice cannot be made (a cancelled order, an appointment not yet completed)", () => {
    const shown = html({ canCreate: false });

    expect(shown).not.toContain("Create an invoice");
    expect(shown).not.toContain("View invoice");
    expect(shown).not.toContain("<button");
    expect(shown).not.toContain("<a ");
    expect(shown, "not even the notice's hidden line, which would leave the empty box on the page with a gap").toBe("");
  });

  it("opens the dialog when the button is pressed", () => {
    const onOpen = vi.fn();
    const tree = SourceInvoiceActionsView(props({ onOpen }));
    const button = findAll(tree, (element) => element.type === "button" && element.props.children === "Create an invoice");

    expect(button).toHaveLength(1);
    (button[0].props.onClick as () => void)();

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

describe("SourceInvoiceActionsView with an invoice", () => {
  const invoice = { id: 8, invoiceNo: "HC-0008", status: "PARTIALLY_PAID" as const };

  it("links to the invoice, by its number", () => {
    expect(html({ invoice })).toMatch(/<a [^>]*href="\/admin\/invoices\/8"[^>]*>[\s\S]*?View invoice HC-0008/);
  });

  it("shows where the invoice stands, as the status chip", () => {
    expect(html({ invoice })).toMatch(/bg-amber-tint[^>]*>Partially paid</);
    expect(html({ invoice: { ...invoice, status: "PAID" } })).toMatch(/bg-green-tint[^>]*>Paid</);
  });

  it("offers no second invoice, even when one could be made", () => {
    expect(html({ invoice, canCreate: true })).not.toContain("Create an invoice");
  });
});

describe("SourceInvoiceActionsView dialog and notice", () => {
  const dialogs = (tree: ReturnType<typeof SourceInvoiceActionsView>) => findAll(tree, (element) => element.type === CreateInvoiceDialog);

  it("shows no dialog until the button is pressed", () => {
    expect(dialogs(SourceInvoiceActionsView(props()))).toHaveLength(0);
  });

  it("shows the dialog for this order, with what it is for and what it comes to, closing and reporting through the handlers it is given", () => {
    const onClose = vi.fn();
    const onSaved = vi.fn();
    const found = dialogs(SourceInvoiceActionsView(props({ open: true, onClose, onSaved })));

    expect(found).toHaveLength(1);
    const dialog = found[0].props as { source: unknown; reference: string; total: string; onClose: () => void; onSaved: (message: string) => void };
    expect(dialog.source).toEqual({ type: "ORDER", id: 55 });
    expect(dialog.reference).toBe("ORD-000055");
    expect(dialog.total).toBe("3650.00");
    dialog.onClose();
    dialog.onSaved("Invoice created");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSaved).toHaveBeenCalledWith("Invoice created");
  });

  it("shows the dialog for an appointment, with no total (the appointment carries no price)", () => {
    const found = dialogs(SourceInvoiceActionsView(props({ open: true, source: { type: "APPOINTMENT", id: 17 }, reference: "BKG-000017", total: undefined })));

    expect((found[0].props as { source: unknown; total?: string }).source).toEqual({ type: "APPOINTMENT", id: 17 });
    expect((found[0].props as { total?: string }).total).toBeUndefined();
  });

  it("carries the notice that says the invoice was made, the dashboard's top centre pill", () => {
    const shown = html({ notice: { message: "Invoice created", visible: true } });

    expect(shown).toContain("Invoice created");
    expect(shown).toContain("glass-app");
  });

  it("still says it was done once the invoice is there and the button has given way to the link", () => {
    const shown = html({ notice: { message: "Invoice created", visible: true }, invoice: { id: 9, invoiceNo: "HC-0009", status: "UNPAID" } });

    expect(shown).toContain("Invoice created");
    expect(shown).toContain("View invoice HC-0009");
  });

  it("shows the notice even when nothing else is left to show (the order was just cancelled after the invoice)", () => {
    expect(html({ canCreate: false, notice: { message: "Invoice created", visible: true } })).toContain("Invoice created");
  });
});
