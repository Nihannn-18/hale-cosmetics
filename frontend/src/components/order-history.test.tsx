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

  it("words the links for bookings when it is the bookings list's pager", () => {
    const html = renderToStaticMarkup(<OrderPager noun="bookings" newer="/account?tab=bookings" older="/account?tab=bookings&page=3" />);

    expect(html).toContain("Newer bookings");
    expect(html).toContain("Older bookings");
    expect(html).toContain('aria-label="Booking pages"');
    expect(html).not.toContain("orders");
  });

  it("words the links for customers, who are listed by name and not by date", () => {
    const html = renderToStaticMarkup(<OrderPager noun="customers" newer="/admin/customers" older="/admin/customers?page=3" />);

    expect(html).toContain("Previous customers");
    expect(html).toContain("Next customers");
    expect(html).toContain('aria-label="Customer pages"');
  });

  it("words the links for invoices", () => {
    const html = renderToStaticMarkup(<OrderPager noun="invoices" newer="/admin/invoices" older="/admin/invoices?page=3" />);

    expect(html).toContain("Newer invoices");
    expect(html).toContain("Older invoices");
    expect(html).toContain('aria-label="Invoice pages"');
  });

  it("words the links for stock movements on the Raw materials page", () => {
    const html = renderToStaticMarkup(<OrderPager noun="movements" newer="/admin/materials?tab=movements" older="/admin/materials?tab=movements&page=3" />);

    expect(html).toContain("Newer movements");
    expect(html).toContain("Older movements");
    expect(html).toContain('aria-label="Movement pages"');
    expect(html).not.toContain("orders");
    expect(html).not.toContain("bookings");
  });

  it("names itself the order pages for orders", () => {
    expect(renderToStaticMarkup(<OrderPager newer="/account" older={null} />)).toContain('aria-label="Order pages"');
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

// The top of the account page: who is logged in, the two tabs of the design (Orders and Bookings), then the list.
describe("AccountOverview", () => {
  const overview = (tab: "orders" | "bookings") =>
    renderToStaticMarkup(
      <AccountOverview name="Nethmi Perera" email="nethmi@example.lk" tab={tab}>
        <p>the list</p>
      </AccountOverview>,
    );

  it("shows the name as the heading and the email under it", () => {
    const html = overview("orders");

    expect(html).toMatch(/<h1[^>]*>Nethmi Perera<\/h1>/);
    expect(html).toContain("nethmi@example.lk");
  });

  it("has the design's two tabs, Orders and Bookings, as links to each list", () => {
    const html = overview("orders");

    expect(html).toContain('aria-label="Account sections"');
    expect(html).toMatch(/<a[^>]*href="\/account"[^>]*>Orders<\/a>/);
    expect(html).toMatch(/<a[^>]*href="\/account\?tab=bookings"[^>]*>Bookings<\/a>/);
  });

  it("marks the tab that is showing, and only that one, in the design's style", () => {
    const orders = overview("orders");
    const bookings = overview("bookings");

    expect(orders.match(/aria-current="page"/g)).toHaveLength(1);
    expect(orders).toMatch(/aria-current="page"[^>]*>Orders</);
    expect(bookings.match(/aria-current="page"/g)).toHaveLength(1);
    expect(bookings).toMatch(/aria-current="page"[^>]*>Bookings</);
    expect(orders).toContain("border-champagne-500");
    expect(orders.match(/border-champagne-500/g)).toHaveLength(1);
    expect(orders).toContain("border-transparent");
  });

  it("shows what it is given under the tabs", () => {
    const html = overview("bookings");

    expect(html.indexOf("Bookings</a>")).toBeLessThan(html.indexOf("the list"));
  });
});
