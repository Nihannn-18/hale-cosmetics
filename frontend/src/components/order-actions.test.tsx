import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { OrderActionsView } from "@/components/order-actions";
import type { OrderStatus } from "@/lib/orders";

type Props = Parameters<typeof OrderActionsView>[0];
type Element = ReactElement<Record<string, unknown>>;

function props(overrides: Partial<Props> = {}): Props {
  return {
    nextStatuses: ["CONFIRMED", "CANCELLED"],
    pending: null,
    message: null,
    error: null,
    whatsAppHref: "https://wa.me/94771234567?text=Hello",
    cancelOpen: false,
    onMove: () => {},
    onAskCancel: () => {},
    onKeep: () => {},
    onConfirmCancel: () => {},
    ...overrides,
  };
}

const view = (overrides: Partial<Props> = {}) => renderToStaticMarkup(<OrderActionsView {...props(overrides)} />);

function findAll(node: ReactNode, matches: (element: Element) => boolean, found: Element[] = []): Element[] {
  if (Array.isArray(node)) {
    node.forEach((child) => findAll(child, matches, found));
  } else if (node && typeof node === "object" && "props" in node) {
    const element = node as Element;
    if (matches(element)) found.push(element);
    findAll(element.props.children as ReactNode, matches, found);
  }
  return found;
}

// The owner's buttons on an order. Which moves show is the API's answer (nextStatuses); the page only draws and sends them.
describe("OrderActionsView", () => {
  it("draws a button for each move the API allows, the forward move first and Cancel order last", () => {
    const html = view({ nextStatuses: ["DISPATCHED", "CANCELLED"] });

    expect(html).toContain(">Mark dispatched<");
    expect(html.indexOf("Mark dispatched")).toBeLessThan(html.indexOf("Cancel order"));
    expect(html).not.toContain("Confirm order");
    expect(html).not.toContain("Mark ready");
  });

  it("draws only the forward button for a move that has no Cancel", () => {
    const html = view({ nextStatuses: ["COMPLETED"] });

    expect(html).toContain(">Mark completed<");
    expect(html).not.toContain("Cancel");
  });

  it("draws no move buttons for an order that is finished, and still offers WhatsApp", () => {
    const html = view({ nextStatuses: [] });

    expect(html).not.toContain("<button");
    expect(html).toContain("Message on WhatsApp");
  });

  it("makes the forward move the dark button and Cancel order the quiet outline one", () => {
    const html = view();

    expect(html).toMatch(/<button[^>]*bg-espresso-900[^>]*>Confirm order</);
    expect(html).toMatch(/<button[^>]*border-espresso-900\/30[^>]*>Cancel order</);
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

  it("opens WhatsApp in a new tab with a link that cannot reach back into the dashboard", () => {
    const html = view();

    expect(html).toMatch(/<a [^>]*href="https:\/\/wa\.me\/94771234567\?text=Hello"[^>]*>Message on WhatsApp</);
    expect(html).toMatch(/<a [^>]*target="_blank"/);
    expect(html).toMatch(/<a [^>]*rel="noopener noreferrer"/);
  });

  it("has no WhatsApp link when the phone could not be turned into one", () => {
    expect(view({ whatsAppHref: null })).not.toContain("WhatsApp");
  });

  it("says what happened once a move worked, politely", () => {
    const html = view({ message: "Order confirmed" });

    expect(html).toMatch(/<p[^>]*role="status"[^>]*>Order confirmed</);
  });

  it("shows the API's words when a move was refused, as an alert", () => {
    const html = view({ error: "The order is already Confirmed." });

    expect(html).toMatch(/<p[^>]*role="alert"[^>]*>The order is already Confirmed\.</);
    expect(html).not.toContain('role="status"');
  });

  it("asks before cancelling: the dialog says it cannot be undone and offers to keep the order", () => {
    const html = view();

    expect(html).toContain("Cancel this order");
    expect(html).toContain("This cannot be undone.");
    expect(html).toContain(">Keep order<");
  });

  it("has no cancel dialog when the order can no longer be cancelled", () => {
    expect(view({ nextStatuses: ["READY"] })).not.toContain("<dialog");
    expect(view({ nextStatuses: [] })).not.toContain("<dialog");
  });
});

describe("OrderActionsView handlers", () => {
  function tree(overrides: Partial<Props> = {}) {
    return OrderActionsView(props(overrides));
  }
  const buttonLabelled = (root: ReactNode, label: string) =>
    findAll(root, (element) => element.type === "button" && element.props.children === label)[0];

  it("sends the move that was pressed", () => {
    const onMove = vi.fn();

    (buttonLabelled(tree({ onMove, nextStatuses: ["READY", "CANCELLED"] }), "Mark ready").props.onClick as () => void)();

    expect(onMove).toHaveBeenCalledOnce();
    expect(onMove).toHaveBeenCalledWith("READY");
  });

  it("asks to cancel, and does not cancel, when Cancel order is pressed", () => {
    const onMove = vi.fn();
    const onAskCancel = vi.fn();

    (buttonLabelled(tree({ onMove, onAskCancel }), "Cancel order").props.onClick as () => void)();

    expect(onAskCancel).toHaveBeenCalledOnce();
    expect(onMove).not.toHaveBeenCalled();
  });

  it("cancels only when the dialog's button is pressed, and backs out with Keep order", () => {
    const onConfirmCancel = vi.fn();
    const onKeep = vi.fn();
    const root = tree({ onConfirmCancel, onKeep });
    // The dialog is a component of its own, so its buttons are reached through the handlers it was given.
    const dialog = findAll(root, (element) => typeof element.type === "function" && "onConfirm" in element.props)[0];

    (dialog.props.onConfirm as () => void)();
    (dialog.props.onCancel as () => void)();

    expect(onConfirmCancel).toHaveBeenCalledOnce();
    expect(onKeep).toHaveBeenCalledOnce();
  });
});
