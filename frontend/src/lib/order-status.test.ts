import { describe, expect, it } from "vitest";

import { anOrder, stepsReached } from "@/lib/order-fixtures";
import { formatDate, formatDay, formatLongDate, statusTone, statusWord, trackSteps } from "@/lib/order-status";
import type { OrderStatus } from "@/lib/orders";

describe("statusWord", () => {
  it("is the word the lifecycles use, in sentence case", () => {
    const words = (["PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED"] as OrderStatus[]).map(statusWord);

    expect(words).toEqual(["Placed", "Confirmed", "Ready", "Dispatched", "Completed", "Cancelled"]);
  });
});

// The account list's chips (Hale Public Screens): green for Confirmed and Completed, clay for Cancelled, plain for the rest.
describe("statusTone", () => {
  it.each([
    ["PLACED", "neutral"],
    ["CONFIRMED", "good"],
    ["READY", "neutral"],
    ["DISPATCHED", "neutral"],
    ["COMPLETED", "good"],
    ["CANCELLED", "bad"],
  ] as const)("%s is %s", (status, tone) => {
    expect(statusTone(status)).toBe(tone);
  });
});

// The stepper draws only the steps an order of that kind can pass. The lifecycle (CLAUDE.md) says Ready is for
// collection and Dispatched is for delivery, so neither kind of order is shown a step it can never reach.
describe("trackSteps", () => {
  const PLACED_AT = "2026-11-08T04:00:00Z";
  const CONFIRMED_AT = "2026-11-09T04:00:00Z";
  const LAST_AT = "2026-11-10T04:00:00Z";

  function summary(order: Parameters<typeof trackSteps>[0]) {
    return trackSteps(order).map((step) => `${step.label}:${step.state}:${step.at ?? "-"}`);
  }

  it("draws Placed, Confirmed, Ready and Completed for a collection order, and never Dispatched", () => {
    const steps = trackSteps(anOrder({ fulfilmentType: "COLLECTION", steps: stepsReached({ PLACED: PLACED_AT }) }));

    expect(steps.map((step) => step.label)).toEqual(["Placed", "Confirmed", "Ready", "Completed"]);
    expect(steps.map((step) => step.status)).toEqual(["PLACED", "CONFIRMED", "READY", "COMPLETED"]);
  });

  it("draws Placed, Confirmed, Dispatched and Completed for a delivery order, and never Ready", () => {
    const steps = trackSteps(anOrder({ fulfilmentType: "DELIVERY", steps: stepsReached({ PLACED: PLACED_AT }) }));

    expect(steps.map((step) => step.label)).toEqual(["Placed", "Confirmed", "Dispatched", "Completed"]);
  });

  it("marks the steps reached so far, with their dates, and leaves the rest pending", () => {
    const order = anOrder({
      status: "CONFIRMED",
      fulfilmentType: "COLLECTION",
      steps: stepsReached({ PLACED: PLACED_AT, CONFIRMED: CONFIRMED_AT }),
    });

    expect(summary(order)).toEqual([
      `Placed:reached:${PLACED_AT}`,
      `Confirmed:reached:${CONFIRMED_AT}`,
      "Ready:pending:-",
      "Completed:pending:-",
    ]);
  });

  it("shows every step reached for a completed order", () => {
    const order = anOrder({
      status: "COMPLETED",
      fulfilmentType: "DELIVERY",
      steps: stepsReached({ PLACED: PLACED_AT, CONFIRMED: CONFIRMED_AT, DISPATCHED: LAST_AT, COMPLETED: LAST_AT }),
    });

    expect(trackSteps(order).map((step) => step.state)).toEqual(["reached", "reached", "reached", "reached"]);
  });

  it("takes each step's date from its own status, not from its position", () => {
    const order = anOrder({
      status: "DISPATCHED",
      fulfilmentType: "DELIVERY",
      steps: stepsReached({
        PLACED: "2026-11-01T04:00:00Z",
        CONFIRMED: "2026-11-02T04:00:00Z",
        READY: "2026-11-05T04:00:00Z",
        DISPATCHED: "2026-11-03T04:00:00Z",
      }),
    });

    expect(trackSteps(order).map((step) => step.at)).toEqual([
      "2026-11-01T04:00:00Z",
      "2026-11-02T04:00:00Z",
      "2026-11-03T04:00:00Z",
      null,
    ]);
  });

  it("ends a cancelled order with a Cancelled step and drops the steps it never reached", () => {
    const afterPlacing = anOrder({
      status: "CANCELLED",
      fulfilmentType: "COLLECTION",
      steps: stepsReached({ PLACED: PLACED_AT, CANCELLED: CONFIRMED_AT }),
    });
    const afterConfirming = anOrder({
      status: "CANCELLED",
      fulfilmentType: "DELIVERY",
      steps: stepsReached({ PLACED: PLACED_AT, CONFIRMED: CONFIRMED_AT, CANCELLED: LAST_AT }),
    });

    expect(summary(afterPlacing)).toEqual([`Placed:reached:${PLACED_AT}`, `Cancelled:cancelled:${CONFIRMED_AT}`]);
    expect(summary(afterConfirming)).toEqual([
      `Placed:reached:${PLACED_AT}`,
      `Confirmed:reached:${CONFIRMED_AT}`,
      `Cancelled:cancelled:${LAST_AT}`,
    ]);
  });

  it("has all steps pending, and never throws, when the order carries no steps", () => {
    const order = anOrder({ steps: [] });

    expect(trackSteps(order).map((step) => step.state)).toEqual(["pending", "pending", "pending", "pending"]);
    expect(trackSteps(order).every((step) => step.at === null)).toBe(true);
  });

  it("does not change the order it was given", () => {
    const order = anOrder({ status: "CANCELLED", steps: stepsReached({ PLACED: PLACED_AT, CANCELLED: LAST_AT }) });
    const before = JSON.stringify(order);

    trackSteps(order);

    expect(JSON.stringify(order)).toBe(before);
  });
});

// Dates are shown in Colombo time, as day month year ("08 Nov 2026"), whatever time zone the browser or server is in.
describe("formatDay and formatDate", () => {
  it("writes the day with two digits and the month as three letters", () => {
    expect(formatDay("2026-11-08T04:00:00Z")).toBe("08 Nov");
    expect(formatDate("2026-11-08T04:00:00Z")).toBe("08 Nov 2026");
    expect(formatDate("2026-11-20T04:35:00Z")).toBe("20 Nov 2026");
  });

  it("writes September as Sep, as the design does", () => {
    expect(formatDate("2026-09-27T04:00:00Z")).toBe("27 Sep 2026");
  });

  it("uses the Colombo day: the day turns over at 18:30 UTC", () => {
    expect(formatDay("2026-11-20T18:29:59Z")).toBe("20 Nov");
    expect(formatDay("2026-11-20T18:30:00Z")).toBe("21 Nov");
    expect(formatDate("2026-12-31T18:30:00Z")).toBe("01 Jan 2027");
  });

  it("shows a dash for a time it cannot read, and never throws", () => {
    expect(formatDay("not a time")).toBe("—");
    expect(formatDate("")).toBe("—");
  });
});

describe("formatLongDate", () => {
  it("writes the day in words, in Colombo time, whatever the zone of the machine", () => {
    expect(formatLongDate("2026-11-14T04:30:00Z")).toBe("14 November 2026");
    // 20:00 UTC is already the next morning in Colombo.
    expect(formatLongDate("2026-12-31T20:00:00Z")).toBe("1 January 2027");
  });

  it("is a dash for something that is not a time", () => {
    expect(formatLongDate("not a date")).toBe("—");
  });
});

