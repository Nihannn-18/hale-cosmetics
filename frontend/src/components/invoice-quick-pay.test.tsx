import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { InvoiceQuickPayView } from "@/components/invoice-quick-pay";
import { PaymentDialog } from "@/components/invoice-dialogs";
import { findAll } from "@/lib/test-tree";

const props = { invoiceNo: "HC-0007", open: false, id: 7, balance: "11250.00", onOpen: () => {}, onSaved: () => {}, onClose: () => {} };

describe("InvoiceQuickPayView", () => {
  it("is a button with the invoice page's own words, named with the invoice for a screen reader", () => {
    const html = renderToStaticMarkup(InvoiceQuickPayView(props));

    expect(html).toContain(">Record a payment</button>");
    expect(html).toContain('aria-label="Record a payment, HC-0007"');
  });

  it("opens the dialog when pressed", () => {
    const onOpen = vi.fn();
    const [button] = findAll(InvoiceQuickPayView({ ...props, onOpen }), (element) => element.type === "button");

    (button.props.onClick as () => void)();

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("draws no dialog until it is opened, and then the payment dialog of that invoice, starting from its balance", () => {
    expect(findAll(InvoiceQuickPayView(props), (element) => element.type === PaymentDialog)).toHaveLength(0);

    const [dialog] = findAll(InvoiceQuickPayView({ ...props, open: true }), (element) => element.type === PaymentDialog);
    expect(dialog.props).toMatchObject({ invoiceId: 7, balance: "11250.00" });
  });

  it("hands the dialog's notice and its closing to the list", () => {
    const onSaved = vi.fn();
    const onClose = vi.fn();
    const [dialog] = findAll(InvoiceQuickPayView({ ...props, open: true, onSaved, onClose }), (element) => element.type === PaymentDialog);

    (dialog.props.onSaved as (message: string) => void)("Payment recorded");
    (dialog.props.onClose as () => void)();

    expect(onSaved).toHaveBeenCalledWith("Payment recorded");
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
