import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { OrderActionsView } from "@/components/order-actions";
import { ActionDialog } from "@/components/ui/dialog";
import type { OrderStatus } from "@/lib/orders";
import { findAll } from "@/lib/test-tree";

type Props = Parameters<typeof OrderActionsView>[0];

function props(overrides: Partial<Props> = {}): Props {
  return {
    nextStatuses: ["CONFIRMED", "CANCELLED"],
    pending: null,
    notice: { message: "", visible: false },
    error: null,
    cancelOpen: false,
    onMove: () => {},
    onAskCancel: () => {},
    onKeep: () => {},
    onConfirmCancel: () => {},
    ...overrides,
  };
}

const view = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<OrderActionsView {...props(overrides)} />);

// The owner's buttons on an order (Admin-v2-Core, "What you can do"). Which moves show is the API's answer (nextStatuses); the page only
// draws and sends them.
describe("OrderActionsView", () => {
  it("draws a button for each move the API allows, the forward move first and Cancel this order last", () => {
    const html = view({ nextStatuses: ["DISPATCHED", "CANCELLED"] });

    expect(html).toContain(">Mark dispatched<");
    expect(html.indexOf("Mark dispatched")).toBeLessThan(html.indexOf("Cancel this order"));
    expect(html).not.toContain("Confirm order");
    expect(html).not.toContain("Mark ready");
  });

  it("draws only the forward button for a move that has no Cancel", () => {
    const html = view({ nextStatuses: ["COMPLETED"] });

    expect(html).toContain(">Mark as completed<");
    expect(html).not.toContain("Cancel this order");
  });

  it("says a finished order has nothing to press, in no button", () => {
    const html = view({ nextStatuses: [] });

    expect(html).not.toContain("<button");
  });

  it("makes the forward move the dark pill and Cancel this order a white one with a hairline, full width and 44 px", () => {
    const html = view();

    expect(html).toMatch(/<button[^>]*class="[^"]*bg-ink text-paper[^"]*"[^>]*>Confirm order</);
    expect(html).toMatch(/<button[^>]*class="[^"]*border border-line-1 bg-paper[^"]*"[^>]*>Cancel this order</);
    expect(html.match(/h-action w-full/g)).toHaveLength(2);
  });

  it("puts what the page gives it (the invoice control) between the forward move and Cancel this order", () => {
    const html = view({ nextStatuses: ["COMPLETED", "CANCELLED"], middle: <button type="button">Create an invoice</button> });

    expect(html.indexOf("Mark as completed")).toBeLessThan(html.indexOf("Create an invoice"));
    expect(html.indexOf("Create an invoice")).toBeLessThan(html.indexOf("Cancel this order"));
  });

  it("explains under the buttons that nothing is sent to the customer, and that cancelling cannot be undone", () => {
    const html = view();

    expect(html).toContain("Moving an order forward changes what the customer sees when they track it. The website sends them nothing: tell them with Message on WhatsApp. Cancelling cannot be undone.");
    expect(html).not.toMatch(/tells the customer|is told/i);
  });

  it("offers no WhatsApp link of its own: it is on the customer's card", () => {
    expect(view()).not.toContain("wa.me");
  });

  // The buttons on the page come before the cancel dialog's own two in the markup.
  const pageButtons = (html: string) => html.split("<dialog")[0].match(/<button[^>]*>/g) ?? [];

  it("holds every button while a move is being made", () => {
    const buttons = pageButtons(view({ pending: "CONFIRMED" as OrderStatus }));

    expect(buttons).toHaveLength(2);
    for (const button of buttons) expect(button).toMatch(/\sdisabled=""/);
  });

  it("leaves the buttons free when nothing is being sent", () => {
    const buttons = pageButtons(view());

    expect(buttons).toHaveLength(2);
    for (const button of buttons) expect(button).not.toMatch(/\sdisabled=""/);
  });

  it("carries the notice that says a move worked, in the dashboard's top centre", () => {
    const html = view({ notice: { message: "Order confirmed", visible: true } });

    expect(html).toContain("Order confirmed");
    expect(html).toContain("glass-app");
    expect(html).toContain("left-1/2");
  });

  it("shows the API's words when a move was refused, as an alert", () => {
    const html = view({ error: "The order is already Confirmed." });

    expect(html).toMatch(/<p[^>]*role="alert"[^>]*>The order is already Confirmed\.</);
  });
});

describe("OrderActionsView, the cancel dialog", () => {
  it("is not drawn until Cancel this order is pressed", () => {
    expect(view()).not.toContain("<dialog");
  });

  it("asks before cancelling, with the board's words, a cross, a warning and Leave it, and says nothing the app does not do", () => {
    const html = view({ cancelOpen: true });

    expect(html).toContain("<dialog");
    expect(html).toContain("Cancel this order");
    expect(html).toContain("The order stays in the list, marked Cancelled. The website sends the customer no message: tell them with Message on WhatsApp.");
    expect(html).toContain(">Cancel the order<");
    expect(html).toContain(">Leave it<");
    expect(html).toContain("Cancelling cannot be undone.");
    expect(html).toMatch(/size-\[38px\][^"]*bg-clay/);
    expect(html).toMatch(/<button[^>]*bg-clay[^>]*>Cancel the order<\/button>/);
    expect(html).not.toMatch(/stock goes back|invoice.*voided|is told/i);
    expect(html).not.toContain("<textarea");
  });

  it("has no cancel dialog when the order can no longer be cancelled", () => {
    expect(view({ nextStatuses: ["READY"], cancelOpen: true })).not.toContain("<dialog");
    expect(view({ nextStatuses: [], cancelOpen: true })).not.toContain("<dialog");
  });
});

describe("OrderActionsView handlers", () => {
  function tree(overrides: Partial<Props> = {}) {
    return OrderActionsView(props(overrides));
  }
  const buttonLabelled = (root: ReactNode, label: string) => findAll(root, (element) => element.type === "button" && element.props.children === label)[0];

  it("sends the move that was pressed", () => {
    const onMove = vi.fn();

    (buttonLabelled(tree({ onMove, nextStatuses: ["READY", "CANCELLED"] }), "Mark ready").props.onClick as () => void)();

    expect(onMove).toHaveBeenCalledOnce();
    expect(onMove).toHaveBeenCalledWith("READY");
  });

  it("asks to cancel, and does not cancel, when Cancel this order is pressed", () => {
    const onMove = vi.fn();
    const onAskCancel = vi.fn();

    (buttonLabelled(tree({ onMove, onAskCancel }), "Cancel this order").props.onClick as () => void)();

    expect(onAskCancel).toHaveBeenCalledOnce();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("cancels only when the dialog's button is pressed, and backs out with Leave it", () => {
    const onConfirmCancel = vi.fn();
    const onKeep = vi.fn();
    const dialog = findAll(tree({ cancelOpen: true, onConfirmCancel, onKeep }), (element) => element.type === ActionDialog)[0];

    (dialog.props.onConfirm as () => void)();
    (dialog.props.onCancel as () => void)();

    expect(onConfirmCancel).toHaveBeenCalledOnce();
    expect(onKeep).toHaveBeenCalledOnce();
    expect(dialog.props).toMatchObject({ tone: "clay", icon: "cross", keepLabel: "Leave it" });
  });
});
