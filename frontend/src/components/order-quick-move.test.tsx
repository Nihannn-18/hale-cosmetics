import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { OrderQuickMoveView } from "@/components/order-quick-move";
import { forwardMove } from "@/lib/order-actions";
import { findAll } from "@/lib/test-tree";

const view = (overrides: Partial<Parameters<typeof OrderQuickMoveView>[0]> = {}) => OrderQuickMoveView({ orderNo: "ORD-000012", status: "CONFIRMED", pending: false, error: null, onMove: () => {}, ...overrides });

describe("forwardMove", () => {
  it("is the first move the API allows that is not Cancel", () => {
    expect(forwardMove(["CONFIRMED", "CANCELLED"])).toBe("CONFIRMED");
    expect(forwardMove(["CANCELLED", "READY"])).toBe("READY");
  });

  it("is nothing when only Cancel, or nothing, is allowed", () => {
    expect(forwardMove(["CANCELLED"])).toBeUndefined();
    expect(forwardMove([])).toBeUndefined();
  });
});

describe("OrderQuickMoveView", () => {
  it("is a button with the move's words, named with the order for a screen reader", () => {
    const html = renderToStaticMarkup(view({ status: "DISPATCHED" }));

    expect(html).toContain(">Mark dispatched</button>");
    expect(html).toContain('aria-label="Mark dispatched, ORD-000012"');
  });

  it("sends the move when pressed", () => {
    const onMove = vi.fn();
    const [button] = findAll(view({ onMove }), (element) => element.type === "button");

    (button.props.onClick as () => void)();

    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it("waits while a move is on its way: disabled and marked busy", () => {
    const html = renderToStaticMarkup(view({ pending: true }));

    expect(html).toMatch(/<button[^>]*disabled=""/);
    expect(html).toContain('aria-busy="true"');
    expect(renderToStaticMarkup(view())).not.toContain('disabled=""');
  });

  it("says what went wrong in the API's words, in clay, as an alert, and says nothing otherwise", () => {
    const html = renderToStaticMarkup(view({ error: "That order can no longer move there." }));

    expect(html).toMatch(/<span role="alert"[^>]*text-clay[^>]*>That order can no longer move there\.<\/span>/);
    expect(renderToStaticMarkup(view())).not.toContain("alert");
  });
});
