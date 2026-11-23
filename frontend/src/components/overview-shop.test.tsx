import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ActivityCard, OrderStatusCard, TodayCard } from "@/components/overview-shop";
import { eightWeeks, someOrders } from "@/lib/overview-data-fixtures";
import type { TodayRow } from "@/lib/overview";

describe("TodayCard", () => {
  const rows: TodayRow[] = [
    { id: 1, who: "Nihan", what: "Consultation", time: "9.30", status: "CONFIRMED" },
    { id: 2, who: "Manuthi", what: "Hydra Facial · Room 1", time: "11.00", status: "CONFIRMED" },
  ];

  it("is headed with the day and lists each confirmed appointment as a link, with its time and status", () => {
    const out = renderToStaticMarkup(<TodayCard date="2026-11-23" rows={rows} />);

    expect(out).toContain(">Today — Mon 23 Nov<");
    expect(out).toMatch(/<a[^>]*href="\/admin\/appointments\/1"/);
    expect(out).toContain("9.30");
    expect(out).toContain("Hydra Facial · Room 1");
    expect(out).toContain("Confirmed");
  });

  it("has a way to the calendar", () => {
    expect(renderToStaticMarkup(<TodayCard date="2026-11-23" rows={rows} />)).toMatch(/<a[^>]*href="\/admin\/calendar"[^>]*>Calendar<\/a>/);
  });

  it("says that nothing is booked, and that it could not load, in their own words", () => {
    expect(renderToStaticMarkup(<TodayCard date="2026-11-23" rows={[]} />)).toContain("Nothing booked today.");
    expect(renderToStaticMarkup(<TodayCard date="2026-11-23" rows={null} />)).toContain("We could not load today&#x27;s appointments.");
  });
});

describe("ActivityCard", () => {
  const card = renderToStaticMarkup(<ActivityCard activity={eightWeeks()} />);

  it("draws eight weeks as grouped bars, orders and appointments side by side, the current week last and marked", () => {
    expect(card).toContain(">How busy you have been<");
    expect(card).toContain("Last 8 weeks");
    expect(card.match(/data-column=/g)).toHaveLength(8);
    expect(card).toContain('data-column="2026-11-23" data-state="current"');
    expect(card).toContain(">Orders placed<");
    expect(card).toContain(">Appointments held<");
  });

  it("says each week in words, singular and plural, for the hover and a screen reader", () => {
    expect(card).toContain("Week of 2 Nov: 4 orders, 0 appointments");
    expect(card).toContain("Week of 23 Nov: 2 orders, 1 appointment");
    expect(card).toContain("<th scope=\"row\">5 Oct</th>");
  });
});

describe("OrderStatusCard", () => {
  const card = renderToStaticMarkup(<OrderStatusCard status={someOrders()} />);

  it("shows each status's count as a link to its orders, and a bar as long as them", () => {
    expect(card).toContain(">Where your orders stand<");
    for (const status of ["PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED"]) expect(card).toContain(`href="/admin/orders?status=${status}"`);
    expect(card).toContain("flex-grow:5");
    expect(card).toContain("flex-grow:2");
  });

  it("says that finished orders are only the last 30 days, and describes the bar in words for a screen reader", () => {
    expect(card).toContain("Finished: last 30 days");
    expect(card).toContain("4 orders open; 5 completed and 1 cancelled in the last 30 days");
  });

  it("counts the dispatched ones among the open orders", () => {
    const out = renderToStaticMarkup(<OrderStatusCard status={{ ...someOrders(), dispatched: 3 }} />);

    expect(out).toContain("7 orders open; 5 completed and 1 cancelled");
  });

  it("colours the statuses by what they mean: amber placed, clay cancelled, green completed", () => {
    expect(card).toContain("bg-amber");
    expect(card).toContain("bg-clay");
    expect(card).toContain("bg-green");
  });
});
