import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { InvoiceActionsView } from "@/components/invoice-actions";
import { PaymentDialog, VoidDialog } from "@/components/invoice-dialogs";
import type { InvoiceStatus } from "@/lib/invoices";
import { findAll } from "@/lib/test-tree";

type Props = Parameters<typeof InvoiceActionsView>[0];

function props(status: InvoiceStatus, overrides: Partial<Props> = {}): Props {
  return {
    invoice: { id: 8, invoiceNo: "HC-0008", status, balance: "4700.00", voidedReason: undefined },
    open: null,
    notice: { message: "", visible: false },
    onOpen: () => {},
    onClose: () => {},
    onSaved: () => {},
    ...overrides,
  };
}

const html = (status: InvoiceStatus, overrides: Partial<Props> = {}) => renderToStaticMarkup(<InvoiceActionsView {...props(status, overrides)} />);
const labels = (status: InvoiceStatus) => [...html(status).matchAll(/<(?:button|a)\b[^>]*>([^<]*)<\/(?:button|a)>/g)].map((match) => match[1]);

// "What you can do" on an invoice (Admin-v2-Billing): Record a payment (dark) and Void this invoice, and View PDF, which the board lacks.
describe("InvoiceActionsView, the buttons", () => {
  it("offers Record a payment, View PDF and Void this invoice while something is owed, in that order", () => {
    expect(labels("UNPAID")).toEqual(["Record a payment", "View PDF", "Void this invoice"]);
    expect(labels("PARTIALLY_PAID")).toEqual(["Record a payment", "View PDF", "Void this invoice"]);
  });

  it("offers no payment on a paid invoice, which owes nothing (the API refuses more than is owed), but still the PDF and Void", () => {
    expect(labels("PAID")).toEqual(["View PDF", "Void this invoice"]);
  });

  it("offers only the PDF on a void invoice: it takes no payment and cannot be voided again", () => {
    expect(labels("VOID")).toEqual(["View PDF"]);
  });

  it("draws Record a payment dark and the others white with a hairline, 44 px high and full width", () => {
    const shown = html("UNPAID");
    const tag = (text: string) => shown.match(new RegExp(`<(?:button|a) [^>]*>${text}<`))?.[0] ?? "";

    expect(tag("Record a payment")).toContain("bg-ink text-paper");
    for (const text of ["Record a payment", "View PDF", "Void this invoice"]) {
      expect(tag(text), text).toContain("h-action");
      expect(tag(text), text).toContain("w-full");
    }
    for (const text of ["View PDF", "Void this invoice"]) {
      expect(tag(text), text).toContain("border border-line-1 bg-paper");
      expect(tag(text), text).not.toContain("bg-ink");
    }
    expect(shown).not.toContain("bg-clay text-paper");
  });

  it("opens the PDF in a new tab, where the browser's viewer can download and print it", () => {
    const shown = html("UNPAID");

    expect(shown).toMatch(/<a [^>]*href="http:\/\/localhost:8080\/api\/v1\/admin\/invoices\/8\/pdf"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>View PDF</);
  });

  it("opens the dialog of the button that was pressed", () => {
    const onOpen = vi.fn();
    const tree = InvoiceActionsView(props("UNPAID", { onOpen }));
    const press = (text: string) => findAll(tree, (element) => element.type === "button" && element.props.children === text)[0].props.onClick as () => void;

    press("Record a payment")();
    press("Void this invoice")();

    expect(onOpen.mock.calls.map((call) => call[0])).toEqual(["payment", "void"]);
  });

  it("says what View PDF opens, and that nothing here changes how it looks, without claiming the owner approved it", () => {
    const shown = html("UNPAID");

    expect(shown).toContain("View PDF opens the printed A4 invoice, which your browser can print or download. Nothing here changes how it looks.");
    expect(shown).not.toContain("approved");
  });
});

describe("InvoiceActionsView, a void invoice", () => {
  it("says so, and that it stays in the list so the numbering has no gaps", () => {
    const shown = html("VOID");

    expect(shown).toContain("This invoice is void. It stays in the list so the numbering has no gaps, and nothing can be recorded against it.");
    expect(shown).toContain("bg-clay-tint");
  });

  it("says why, in the owner's own words, when a reason was recorded", () => {
    const shown = html("VOID", { invoice: { ...props("VOID").invoice, voidedReason: "Raised against the wrong order" } });

    expect(shown).toContain("Why: Raised against the wrong order");
  });

  it("says no why when none was recorded", () => {
    expect(html("VOID")).not.toContain("Why:");
  });

  it("says nothing of being void on a live invoice", () => {
    expect(html("UNPAID")).not.toContain("This invoice is void");
  });
});

describe("InvoiceActionsView, the dialogs", () => {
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

describe("InvoiceActionsView, the notice", () => {
  it("says what was done, in the dashboard's glass notice at the top centre", () => {
    const shown = html("PAID", { notice: { message: "Payment recorded", visible: true } });

    expect(shown).toContain("Payment recorded");
    expect(shown).toContain("glass-app");
    expect(shown).toContain("left-1/2");
  });

  it("shows no words when nothing was done", () => {
    expect(html("PAID")).not.toContain("Payment recorded");
  });
});
