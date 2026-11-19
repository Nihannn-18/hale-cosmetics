import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { InvoiceActionsView } from "@/components/invoice-actions";
import { PaymentDialog, VoidDialog } from "@/components/invoice-dialogs";
import type { InvoiceStatus } from "@/lib/invoices";
import { findAll } from "@/lib/test-tree";

type Props = Parameters<typeof InvoiceActionsView>[0];

function props(status: InvoiceStatus, overrides: Partial<Props> = {}): Props {
  return { invoice: { id: 8, invoiceNo: "HC-0008", status, balance: "4700.00" }, open: null, message: null, onOpen: () => {}, onClose: () => {}, onSaved: () => {}, ...overrides };
}

const html = (status: InvoiceStatus, overrides: Partial<Props> = {}) => renderToStaticMarkup(<InvoiceActionsView {...props(status, overrides)} />);
const labels = (status: InvoiceStatus) => [...html(status).matchAll(/<(?:button|a)\b[^>]*>([^<]*)<\/(?:button|a)>/g)].map((match) => match[1]);

// The owner's buttons on an invoice: the design's Record payment (dark) and Void (a clay outline), and one more for the PDF, which the
// design lacks.
describe("InvoiceActionsView buttons", () => {
  it("offers the PDF, Record payment and Void while something is owed", () => {
    expect(labels("UNPAID")).toEqual(["View PDF", "Record payment", "Void"]);
    expect(labels("PARTIALLY_PAID")).toEqual(["View PDF", "Record payment", "Void"]);
  });

  it("offers no payment on a paid invoice, which owes nothing, but still the PDF and Void", () => {
    expect(labels("PAID")).toEqual(["View PDF", "Void"]);
  });

  it("offers only the PDF on a void invoice: it takes no payment and cannot be voided again", () => {
    expect(labels("VOID")).toEqual(["View PDF"]);
  });

  it("draws Record payment dark and Void as a clay outline, as the design does", () => {
    const shown = html("UNPAID");

    expect(shown).toMatch(/bg-espresso-900[^>]*>Record payment</);
    expect(shown).toMatch(/border-clay-500\/45[^>]*text-clay-700[^>]*>Void</);
  });

  it("opens the PDF in a new tab, where the browser's viewer can download and print it", () => {
    const shown = html("UNPAID");

    expect(shown).toMatch(/<a [^>]*href="http:\/\/localhost:8080\/api\/v1\/admin\/invoices\/8\/pdf"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>View PDF</);
  });

  it("opens the dialog of the button that was pressed", () => {
    const onOpen = vi.fn();
    const tree = InvoiceActionsView(props("UNPAID", { onOpen }));
    const press = (text: string) => findAll(tree, (element) => element.type === "button" && element.props.children === text)[0].props.onClick as () => void;

    press("Record payment")();
    press("Void")();

    expect(onOpen.mock.calls.map((call) => call[0])).toEqual(["payment", "void"]);
  });
});

describe("InvoiceActionsView dialogs", () => {
  const dialogs = (tree: ReturnType<typeof InvoiceActionsView>, type: unknown) => findAll(tree, (element) => element.type === type);

  it("shows no dialog until a button is pressed", () => {
    const tree = InvoiceActionsView(props("UNPAID"));

    expect(dialogs(tree, PaymentDialog)).toHaveLength(0);
    expect(dialogs(tree, VoidDialog)).toHaveLength(0);
  });

  it("shows the payment dialog, with the invoice and what is owed, and only that one", () => {
    const tree = InvoiceActionsView(props("PARTIALLY_PAID", { open: "payment" }));

    const open = dialogs(tree, PaymentDialog);
    expect(open).toHaveLength(1);
    expect(open[0].props).toMatchObject({ invoiceId: 8, balance: "4700.00" });
    expect(dialogs(tree, VoidDialog)).toHaveLength(0);
  });

  it("shows the void dialog for this invoice, and only that one", () => {
    const tree = InvoiceActionsView(props("PAID", { open: "void" }));

    const open = dialogs(tree, VoidDialog);
    expect(open).toHaveLength(1);
    expect(open[0].props).toMatchObject({ invoiceId: 8 });
    expect(dialogs(tree, PaymentDialog)).toHaveLength(0);
  });

  it("closes and says what was done through the handlers it is given", () => {
    const onClose = vi.fn();
    const onSaved = vi.fn();
    const tree = InvoiceActionsView(props("UNPAID", { open: "payment", onClose, onSaved }));
    const dialog = dialogs(tree, PaymentDialog)[0].props as { onClose: () => void; onSaved: (message: string) => void };

    dialog.onClose();
    dialog.onSaved("Payment recorded");

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSaved).toHaveBeenCalledWith("Payment recorded");
  });
});

describe("InvoiceActionsView notice", () => {
  it("says what was done, as the design's dark toast", () => {
    expect(html("PAID", { message: "Payment recorded" })).toMatch(/<p [^>]*role="status"[^>]*>Payment recorded<\/p>/);
  });

  it("shows no notice when nothing was done", () => {
    expect(html("PAID")).not.toContain('role="status"');
  });
});
