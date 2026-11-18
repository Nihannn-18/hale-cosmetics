import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OrderStepper } from "@/components/order-stepper";
import { anOrder, stepsReached } from "@/lib/order-fixtures";
import { trackSteps } from "@/lib/order-status";

function stepper(order = anOrder()) {
  return renderToStaticMarkup(<OrderStepper steps={trackSteps(order)} />);
}

describe("OrderStepper", () => {
  it("is a list with one item per step, labelled in the lifecycle's words", () => {
    const html = stepper(anOrder({ fulfilmentType: "COLLECTION" }));

    expect(html).toContain("<ol");
    expect(html.match(/<li/g)).toHaveLength(4);
    for (const label of ["Placed", "Confirmed", "Ready", "Completed"]) expect(html).toContain(label);
    expect(html).not.toContain("Dispatched");
  });

  it("shows a delivery order's Dispatched step and not Ready", () => {
    const html = stepper(anOrder({ fulfilmentType: "DELIVERY" }));

    expect(html).toContain("Dispatched");
    expect(html).not.toContain("Ready");
  });

  it("draws a reached step with a gold bar and its date, and a pending step grey with a dash", () => {
    const html = stepper(
      anOrder({
        status: "CONFIRMED",
        steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CONFIRMED: "2026-11-09T04:00:00Z" }),
      }),
    );

    expect(html.match(/bg-champagne-500/g)).toHaveLength(2);
    expect(html.match(/bg-espresso-900\/15/g)).toHaveLength(2);
    expect(html).toContain("08 Nov");
    expect(html).toContain("09 Nov");
    expect(html.match(/—/g)).toHaveLength(2);
  });

  it("makes the label of a reached step dark and of a pending step faint", () => {
    const html = stepper(anOrder({ steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z" }) }));

    // The date under a step is faint too, so the labels are told apart by their own tracking class.
    expect(html.match(/tracking-\[0\.1em\] text-espresso-900"/g)).toHaveLength(1);
    expect(html.match(/tracking-\[0\.1em\] text-espresso-900\/45"/g)).toHaveLength(3);
  });

  it("tells a screen reader which steps were reached", () => {
    const html = stepper(anOrder({ steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z" }) }));

    expect(html.match(/Reached/g)).toHaveLength(1);
    expect(html.match(/Not reached yet/g)).toHaveLength(3);
  });

  it("ends a cancelled order in clay with the date it was cancelled", () => {
    const html = stepper(
      anOrder({
        status: "CANCELLED",
        steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CANCELLED: "2026-11-09T04:00:00Z" }),
      }),
    );

    expect(html.match(/<li/g)).toHaveLength(2);
    expect(html).toContain("Cancelled");
    expect(html).toContain("bg-clay-500");
    expect(html).toContain("text-clay-700");
    expect(html).toContain("09 Nov");
    expect(html).not.toContain("Confirmed");
  });

  it("draws nothing at all for no steps", () => {
    expect(renderToStaticMarkup(<OrderStepper steps={[]} />)).not.toContain("<li");
  });
});

// The dashboard's stepper is a little wider and further from the heading than the shop's (Hale Dashboard).
describe("OrderStepper size", () => {
  const sized = (size?: "customer" | "owner") =>
    renderToStaticMarkup(<OrderStepper steps={trackSteps(anOrder())} size={size} />);

  it("is the shop's size by default", () => {
    for (const html of [sized(), sized("customer")]) {
      expect(html).toContain("flex-[1_1_90px]");
      expect(html).toContain("mt-[26px]");
    }
  });

  it("is wider for the owner", () => {
    const html = sized("owner");

    expect(html).toContain("flex-[1_1_110px]");
    expect(html).toContain("mt-[30px]");
    expect(html).not.toContain("flex-[1_1_90px]");
  });
});
