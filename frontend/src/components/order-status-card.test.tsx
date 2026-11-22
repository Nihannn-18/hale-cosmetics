import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OrderStatusCard } from "@/components/order-status-card";
import { anOrder, stepsReached } from "@/lib/order-fixtures";

// The "found" card of the Track an order board: the reference, when it was placed and what it came to, the status as a chip, and the timeline.
describe("OrderStatusCard", () => {
  it("shows the reference in the mono face, large", () => {
    const html = renderToStaticMarkup(<OrderStatusCard order={anOrder()} />);

    expect(html).toMatch(/<div class="[^"]*font-ref text-\[18px\] font-medium[^"]*">ORD-000123</);
  });

  it("says when the order was placed and what it came to, from the API's own total", () => {
    const html = renderToStaticMarkup(<OrderStatusCard order={anOrder({ total: "13950.00" })} />);

    expect(html).toContain("Placed 20 Nov 2026 · Rs. 13,950");
  });

  it("shows the status as the chip, in the one mapping's colours", () => {
    const placed = renderToStaticMarkup(<OrderStatusCard order={anOrder()} />);
    const confirmed = renderToStaticMarkup(
      <OrderStatusCard order={anOrder({ status: "CONFIRMED", steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CONFIRMED: "2026-11-09T04:00:00Z" }) })} />,
    );
    const cancelled = renderToStaticMarkup(
      <OrderStatusCard order={anOrder({ status: "CANCELLED", steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CANCELLED: "2026-11-09T04:00:00Z" }) })} />,
    );

    expect(placed).toMatch(/bg-amber-tint text-amber[^"]*">Placed</);
    expect(confirmed).toMatch(/bg-green-tint text-green[^"]*">Confirmed</);
    expect(cancelled).toMatch(/bg-clay-tint text-clay[^"]*">Cancelled</);
  });

  it("draws the timeline for that kind of order", () => {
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

  it("has no first-round tokens", () => {
    expect(renderToStaticMarkup(<OrderStatusCard order={anOrder()} />)).not.toMatch(/espresso|champagne|font-mono|uppercase|clay-700/);
  });
});
