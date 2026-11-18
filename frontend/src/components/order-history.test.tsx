import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AccountOverview } from "@/components/account-overview";
import { OrderHistory, OrderPager } from "@/components/order-history";
import type { OrderSummary } from "@/lib/orders";

const rows: OrderSummary[] = [
  {
    orderNo: "ORD-000124",
    status: "PLACED",
    fulfilmentType: "DELIVERY",
    itemsSummary: "Alpha Arbutin Serum ×2, SPF Cream",
    total: "5750.00",
    createdAt: "2026-11-08T04:00:00Z",
  },
  {
    orderNo: "ORD-000100",
    status: "COMPLETED",
    fulfilmentType: "COLLECTION",
    itemsSummary: "Charcoal Soap, Kojic Soap",
    total: "2500.00",
    createdAt: "2026-10-19T04:00:00Z",
  },
  {
    orderNo: "ORD-000098",
    status: "CANCELLED",
    fulfilmentType: "COLLECTION",
    itemsSummary: "Coconut Body Butter",
    total: "4000.00",
    createdAt: "2026-09-27T04:00:00Z",
  },
];

// The Orders list of the Account design: reference, the items, the date, the total and the status.
describe("OrderHistory", () => {
  it("lists every order, in the order the API gave them", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={rows} />);

    expect(html.match(/<li/g)).toHaveLength(3);
    expect(html.indexOf("ORD-000124")).toBeLessThan(html.indexOf("ORD-000100"));
    expect(html.indexOf("ORD-000100")).toBeLessThan(html.indexOf("ORD-000098"));
  });

  it("shows the reference in the monospace face, the items as the API worded them, and the date in Colombo time", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={rows} />);

    expect(html).toMatch(/font-mono[^"]*"[^>]*>ORD-000124</);
    expect(html).toContain("Alpha Arbutin Serum ×2, SPF Cream");
    expect(html).toContain("08 Nov 2026");
    expect(html).toContain("19 Oct 2026");
    expect(html).toContain("27 Sep 2026");
  });

  it("shows the total from the API, formatted, and never adds anything up", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={rows} />);

    expect(html).toContain("Rs. 5,750");
    expect(html).toContain("Rs. 2,500");
    expect(html).toContain("Rs. 4,000");
    expect(html).not.toContain("12,250");
  });

  it("shows each order's status as a chip", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={rows} />);

    expect(html).toContain(">Placed<");
    expect(html).toContain(">Completed<");
    expect(html).toContain(">Cancelled<");
    expect(html).toContain("text-forest-700");
    expect(html).toContain("text-clay-700");
  });

  it("links each row to its own order page", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={rows} />);

    for (const row of rows) expect(html).toContain(`href="/account/orders/${row.orderNo}"`);
    expect(html.match(/href="\/account\/orders\//g)).toHaveLength(3);
  });

  it("invites the customer to the shop when there are no orders", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={[]} />);

    expect(html).toContain("No orders yet");
    expect(html).toContain('href="/shop"');
    expect(html).not.toContain("<li");
  });
});

describe("OrderPager", () => {
  it("shows nothing when there is nowhere to go", () => {
    expect(renderToStaticMarkup(<OrderPager newer={null} older={null} />)).toBe("");
  });

  it("links to newer and older orders where there are some", () => {
    const html = renderToStaticMarkup(<OrderPager newer="/account" older="/account?page=3" />);

    expect(html).toContain('href="/account"');
    expect(html).toContain("Newer orders");
    expect(html).toContain('href="/account?page=3"');
    expect(html).toContain("Older orders");
  });

  it("shows only the link that leads somewhere", () => {
    const olderOnly = renderToStaticMarkup(<OrderPager newer={null} older="/account?page=2" />);
    const newerOnly = renderToStaticMarkup(<OrderPager newer="/account?page=2" older={null} />);

    expect(olderOnly).toContain("Older orders");
    expect(olderOnly).not.toContain("Newer orders");
    expect(newerOnly).toContain("Newer orders");
    expect(newerOnly).not.toContain("Older orders");
  });
});

// The top of the account page: who is logged in, then the Orders list.
describe("AccountOverview", () => {
  it("shows the name as the heading and the email under it", () => {
    const html = renderToStaticMarkup(
      <AccountOverview name="Nethmi Perera" email="nethmi@example.lk">
        <p>the list</p>
      </AccountOverview>,
    );

    expect(html).toMatch(/<h1[^>]*>Nethmi Perera<\/h1>/);
    expect(html).toContain("nethmi@example.lk");
  });

  it("labels the list as Orders, in the style of the design's tab, and shows what it is given under it", () => {
    const html = renderToStaticMarkup(
      <AccountOverview name="Nethmi Perera" email="nethmi@example.lk">
        <p>the list</p>
      </AccountOverview>,
    );

    expect(html).toMatch(/<h2[^>]*>Orders<\/h2>/);
    expect(html).toContain("border-champagne-500");
    expect(html.indexOf("Orders</h2>")).toBeLessThan(html.indexOf("the list"));
    expect(html).not.toContain("Bookings");
  });
});
