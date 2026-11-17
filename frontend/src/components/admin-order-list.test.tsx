import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminOrderList } from "@/components/admin-order-list";
import type { AdminOrderRow } from "@/lib/admin-orders";

const rows: AdminOrderRow[] = [
  {
    id: 7,
    orderNo: "ORD-000007",
    status: "PLACED",
    fulfilmentType: "DELIVERY",
    paymentPreference: "BANK_TRANSFER",
    customerName: "Nethmi Perera",
    customerPhone: "94771234567",
    total: "13950.00",
    createdAt: "2026-11-08T04:00:00Z",
  },
  {
    id: 6,
    orderNo: "ORD-000006",
    status: "CONFIRMED",
    fulfilmentType: "COLLECTION",
    paymentPreference: "CASH",
    customerName: "Dinuka Jayawardena",
    customerPhone: "94772222222",
    total: "11250.00",
    createdAt: "2026-11-08T03:00:00Z",
  },
  {
    id: 5,
    orderNo: "ORD-000005",
    status: "CANCELLED",
    fulfilmentType: "COLLECTION",
    paymentPreference: "CASH",
    customerName: "Kavindi Rathnayake",
    customerPhone: "94773333333",
    total: "6000.00",
    createdAt: "2026-11-03T03:00:00Z",
  },
];

const list = (status?: Parameters<typeof AdminOrderList>[0]["status"], orders = rows) =>
  renderToStaticMarkup(<AdminOrderList orders={orders} status={status} />);

// The Orders screen of the dashboard design: filter pills, then a table of reference, customer, date, total and status.
describe("AdminOrderList filters", () => {
  it("has All and the six statuses as links, each to the list filtered by it", () => {
    const html = list();

    expect(html).toMatch(/<a [^>]*href="\/admin\/orders"[^>]*>All</);
    for (const [word, status] of [
      ["Placed", "PLACED"],
      ["Confirmed", "CONFIRMED"],
      ["Ready", "READY"],
      ["Dispatched", "DISPATCHED"],
      ["Completed", "COMPLETED"],
      ["Cancelled", "CANCELLED"],
    ]) {
      expect(html, word).toMatch(new RegExp(`<a [^>]*href="/admin/orders\\?status=${status}"[^>]*>${word}<`));
    }
  });

  it("marks All as the chosen one when there is no filter, dark as the design draws it", () => {
    const html = list();

    expect(html).toMatch(/<a [^>]*aria-current="page"[^>]*bg-espresso-900[^>]*>All</);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("marks the filter that is on, and no other", () => {
    const html = list("READY");

    expect(html).toMatch(/<a [^>]*aria-current="page"[^>]*>Ready</);
    expect(html).not.toMatch(/<a [^>]*aria-current="page"[^>]*>All</);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("keeps the pills when there is nothing to list", () => {
    const html = list("READY", []);

    expect(html).toContain(">All<");
    expect(html).toContain(">Cancelled<");
  });
});

describe("AdminOrderList table", () => {
  it("has the design's columns", () => {
    const html = list();

    for (const column of ["Reference", "Customer", "Date", "Total", "Status"]) expect(html).toContain(`>${column}<`);
  });

  it("has a row per order in the order given, each opening that order", () => {
    const html = list();

    expect(html).toMatch(/<a [^>]*href="\/admin\/orders\/7"/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/orders\/6"/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/orders\/5"/);
    expect(html.indexOf("ORD-000007")).toBeLessThan(html.indexOf("ORD-000006"));
    expect(html.indexOf("ORD-000006")).toBeLessThan(html.indexOf("ORD-000005"));
  });

  it("shows the reference in the monospace face, the customer, the date in Colombo time and the API's total", () => {
    const html = list();

    expect(html).toMatch(/font-mono[^"]*"[^>]*>ORD-000007</);
    expect(html).toContain("Nethmi Perera");
    expect(html).toContain("08 Nov 2026");
    expect(html).toContain("03 Nov 2026");
    expect(html).toContain("Rs. 13,950");
    expect(html).toContain("Rs. 11,250");
    expect(html).not.toContain("31,200");
  });

  it("moves the date under the customer's name on a narrow screen, where the Date column is dropped so Status stays in view", () => {
    const html = list(undefined, [rows[0]]);

    expect(html.match(/08 Nov 2026/g)).toHaveLength(2);
    expect(html).toMatch(/min-\[900px\]:hidden[^>]*>08 Nov 2026</);
    expect(html).toMatch(/hidden[^"]*min-\[900px\]:block[^"]*"[^>]*>08 Nov 2026</);
    expect(html).toMatch(/hidden[^"]*min-\[900px\]:block[^"]*"[^>]*>Date</);
  });

  it("shows each status as the designed chip", () => {
    const html = list();

    expect(html).toContain(">Placed<");
    expect(html).toContain(">Confirmed<");
    expect(html).toContain(">Cancelled<");
    expect(html).toContain("text-forest-700");
    expect(html).toContain("text-clay-700");
  });

  it("says there are no orders yet, with no table, when there is nothing at all", () => {
    const html = list(undefined, []);

    expect(html).toContain("There are no orders yet.");
    expect(html).not.toContain(">Reference<");
  });

  it("says there are no orders of the status that was chosen", () => {
    expect(list("READY", [])).toContain("There are no ready orders.");
    expect(list("CANCELLED", [])).toContain("There are no cancelled orders.");
  });
});
