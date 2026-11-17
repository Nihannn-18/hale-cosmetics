import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OrderStatusCard } from "@/components/order-status-card";
import { anOrder, stepsReached } from "@/lib/order-fixtures";

// The "found" card of the Track an order design: the reference, when it was placed and what it came to, and the stepper.
describe("OrderStatusCard", () => {
  it("shows the reference in the monospace face", () => {
    const html = renderToStaticMarkup(<OrderStatusCard order={anOrder()} />);

    expect(html).toContain("ORD-000123");
    expect(html).toMatch(/font-mono[^"]*"[^>]*>ORD-000123</);
  });

  it("says when the order was placed and what it came to, from the API's own total", () => {
    const html = renderToStaticMarkup(<OrderStatusCard order={anOrder({ total: "13950.00" })} />);

    expect(html).toContain("Placed 20 Nov 2026 · Rs. 13,950");
  });

  it("draws the stepper for that kind of order", () => {
    const collection = renderToStaticMarkup(<OrderStatusCard order={anOrder({ fulfilmentType: "COLLECTION" })} />);
    const delivery = renderToStaticMarkup(<OrderStatusCard order={anOrder({ fulfilmentType: "DELIVERY" })} />);

    expect(collection).toContain("Ready");
    expect(collection).not.toContain("Dispatched");
    expect(delivery).toContain("Dispatched");
    expect(delivery).not.toContain("Ready");
  });

  it("states the status in words for a screen reader", () => {
    const html = renderToStaticMarkup(
      <OrderStatusCard
        order={anOrder({ status: "CONFIRMED", steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CONFIRMED: "2026-11-09T04:00:00Z" }) })}
      />,
    );

    expect(html).toContain("Status: Confirmed");
  });

  it("shows a cancelled order as cancelled", () => {
    const html = renderToStaticMarkup(
      <OrderStatusCard
        order={anOrder({ status: "CANCELLED", steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CANCELLED: "2026-11-09T04:00:00Z" }) })}
      />,
    );

    expect(html).toContain("Status: Cancelled");
    expect(html).toContain("text-clay-700");
  });
});
