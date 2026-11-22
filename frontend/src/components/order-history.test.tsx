import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AccountOverview } from "@/components/account-overview";
import { LogoutButton } from "@/components/auth-forms";
import { OrderHistory, OrderPager } from "@/components/order-history";
import { findAll } from "@/lib/test-tree";
import type { OrderSummary } from "@/lib/orders";

// The overview's Sign out button uses the router, and there is none outside Next.js, so this test file gives it a stand-in.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}));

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

// The Orders list of the Account board (Public-v2-Booking): reference, the date and items, the total, the status chip and a chevron.
describe("OrderHistory", () => {
  it("lists every order, in the order the API gave them", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={rows} />);

    expect(html.match(/<li/g)).toHaveLength(3);
    expect(html.indexOf("ORD-000124")).toBeLessThan(html.indexOf("ORD-000100"));
    expect(html.indexOf("ORD-000100")).toBeLessThan(html.indexOf("ORD-000098"));
  });

  it("shows the reference in the monospace face, the items as the API worded them, and the date in Colombo time", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={rows} />);

    expect(html).toMatch(/font-ref[^"]*"[^>]*>ORD-000124</);
    expect(html).toContain("Alpha Arbutin Serum ×2, SPF Cream");
    expect(html).toContain("08 Nov 2026 · Alpha Arbutin Serum ×2, SPF Cream");
    expect(html).toContain("19 Oct 2026 · Charcoal Soap, Kojic Soap");
    expect(html).toContain("27 Sep 2026 · Coconut Body Butter");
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
    expect(html).toContain("text-green");
    expect(html).toContain("text-clay");
  });

  it("draws each row as a bordered card that darkens its edge on hover, with a chevron at its end", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={rows} />);

    expect(html.match(/rounded-card border border-line-1/g)).toHaveLength(3);
    expect(html.match(/hover:border-ink/g)).toHaveLength(3);
    expect(html.match(/d="m10 6 6 6-6 6"/g)).toHaveLength(3);
  });

  it("links each row to its own order page", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={rows} />);

    for (const row of rows) expect(html).toContain(`href="/account/orders/${row.orderNo}"`);
    expect(html.match(/href="\/account\/orders\//g)).toHaveLength(3);
  });

  it("invites the customer to the shop when there are no orders, in the board's words", () => {
    const html = renderToStaticMarkup(<OrderHistory orders={[]} />);

    expect(html).toContain("No orders yet");
    expect(html).toContain("When you order something it appears here, with where it has got to.");
    expect(html).toContain('href="/shop"');
    expect(html).toContain("Shop skincare");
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

  it("draws its links as quiet round buttons in the middle, 44 px high", () => {
    const html = renderToStaticMarkup(<OrderPager newer="/account" older="/account?page=3" />);

    expect(html.match(/rounded-pill border border-line-1/g)).toHaveLength(2);
    expect(html.match(/h-action/g)).toHaveLength(2);
    expect(html).toContain("justify-center");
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

// The top of the account page (Public-v2-Booking, "Account"): the heading, who is signed in with a way to sign out, the two tabs (Orders and
// Bookings) on a line, then the list.
describe("AccountOverview", () => {
  const overview = (tab: "orders" | "bookings") =>
    renderToStaticMarkup(
      <AccountOverview email="nethmi@example.lk" tab={tab}>
        <p>the list</p>
      </AccountOverview>,
    );

  it("has the board's heading, and says who is signed in with a way to sign out", () => {
    const html = overview("orders");

    expect(html).toMatch(/<h1[^>]*>Your account<\/h1>/);
    expect(html).toContain("Signed in as nethmi@example.lk");
    expect(html).toMatch(/<button[^>]*>Sign out<\/button>/);
  });

  it("signs out to the shop, not to a page that would send the customer straight back to log in", () => {
    const tree = AccountOverview({ email: "nethmi@example.lk", tab: "orders", children: null });
    const [button] = findAll(tree, (element) => element.type === LogoutButton);

    expect(button.props.redirectTo).toBe("/shop");
  });

  it("has the board's two tabs, Orders and Bookings, as links to each list, with no count the page could not know", () => {
    const html = overview("orders");

    expect(html).toContain('aria-label="Account sections"');
    expect(html).toMatch(/<a[^>]*href="\/account"[^>]*>Orders<\/a>/);
    expect(html).toMatch(/<a[^>]*href="\/account\?tab=bookings"[^>]*>Bookings<\/a>/);
    expect(html).not.toMatch(/Orders<span/);
  });

  it("marks the tab that is showing, and only that one, with an ink line and a bolder word", () => {
    const orders = overview("orders");
    const bookings = overview("bookings");

    expect(orders.match(/aria-current="page"/g)).toHaveLength(1);
    expect(orders).toMatch(/aria-current="page"[^>]*>Orders</);
    expect(bookings.match(/aria-current="page"/g)).toHaveLength(1);
    expect(bookings).toMatch(/aria-current="page"[^>]*>Bookings</);
    expect(orders.match(/border-ink font-semibold/g)).toHaveLength(1);
    expect(orders).toContain("border-transparent");
  });

  it("keeps each tab 44 px high, and uses no first-round colour", () => {
    const html = overview("orders");

    expect(html.match(/min-h-11/g)?.length).toBeGreaterThanOrEqual(3);
    for (const old of ["champagne", "espresso", "ivory", "sand-"]) expect(html).not.toContain(old);
  });

  it("shows what it is given under the tabs", () => {
    const html = overview("bookings");

    expect(html.indexOf("Bookings</a>")).toBeLessThan(html.indexOf("the list"));
  });
});
