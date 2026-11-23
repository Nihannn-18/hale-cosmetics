import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminOrderList } from "@/components/admin-order-list";
import type { AdminOrderRow } from "@/lib/admin-orders";
import type { OrderStatus } from "@/lib/orders";

// The rows hold client buttons, which ask the router for a refresh; there is no app router in a string render.
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));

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
    nextStatuses: ["CONFIRMED", "CANCELLED"],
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
    nextStatuses: ["READY", "CANCELLED"],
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
    nextStatuses: [],
  },
];

const list = (orders: AdminOrderRow[] = rows, status?: OrderStatus) => renderToStaticMarkup(<AdminOrderList orders={orders} status={status} />);

// The Orders list of the dashboard (Admin-v2-Core): the status pills, then a table in a card where each row opens the order.
describe("AdminOrderList, the pills", () => {
  it("has the board's seven status pills as the one filter pill", () => {
    const html = list();

    for (const label of ["All", "Placed", "Confirmed", "Ready", "Dispatched", "Completed", "Cancelled"]) {
      expect(html, label).toMatch(new RegExp(`<a [^>]*class="press inline-flex h-pill[^"]*"[^>]*>${label}</a>`));
    }
  });

  it("marks the chosen status, and only that one, in the ink pill, and All when nothing is chosen", () => {
    expect(list(rows, "READY").match(/aria-current="true"/g)).toHaveLength(1);
    expect(list(rows, "READY")).toMatch(/aria-current="true"[^>]*>Ready</);
    expect(list()).toMatch(/aria-current="true"[^>]*>All</);
    expect(list().match(/border-ink bg-ink font-semibold text-paper/g)).toHaveLength(1);
  });

  it("links each pill to its own filter", () => {
    const html = list();

    expect(html).toContain('href="/admin/orders?status=PLACED"');
    expect(html).toContain('href="/admin/orders?status=CANCELLED"');
    expect(html).toMatch(/<a [^>]*href="\/admin\/orders"[^>]*>All</);
  });

  it("draws no counts on the pills: the API sends a page at a time, so the page cannot know a total", () => {
    const pills = list().match(/<nav aria-label="Filter by status"[\s\S]*?<\/nav>/)?.[0] ?? "";

    expect(pills).toContain("Placed");
    expect(pills).not.toContain("opacity-60");
  });

  it("has the board's search box, a plain form that asks the list again, so it works without a script", () => {
    const html = list();

    const opening = html.match(/<form [^>]*>/)?.[0] ?? "";
    const input = html.match(/<input [^>]*type="search"[^>]*>/)?.[0] ?? "";

    expect(opening).toContain('action="/admin/orders"');
    expect(opening).toContain('method="get"');
    expect(opening).toContain('role="search"');
    expect(input).toContain('placeholder="Reference, name or phone"');
    expect(input).toContain('aria-label="Search orders"');
  });

  it("keeps the chosen status through a search, and the search through the pills", () => {
    const html = renderToStaticMarkup(<AdminOrderList orders={rows} status="READY" q="Nethmi" />);

    expect(html).toContain('<input type="hidden" name="status" value="READY"/>');
    expect(html.match(/<input [^>]*type="search"[^>]*>/)?.[0]).toContain('value="Nethmi"');
    expect(html).toContain('href="/admin/orders?status=PLACED&amp;q=Nethmi"');
    expect(html).toMatch(/<a [^>]*href="\/admin\/orders\?q=Nethmi"[^>]*>All</);
  });

  it("carries no hidden status when there is none", () => {
    expect(list()).not.toContain('type="hidden"');
  });
});

describe("AdminOrderList, the table", () => {
  it("has the board's columns, with the way the customer said they would pay in place of an invoice's status, and a hidden one for the way in", () => {
    const html = list();

    for (const heading of ["Reference", "Customer", "Placed", "How", "Pays by", "Total", "Status"]) expect(html, heading).toContain(`>${heading}</th>`);
    expect(html).not.toContain(">Payment</th>");
    expect(html).toContain('<span class="sr-only">Next step</span>');
  });

  it("sits in a card, in the shared table", () => {
    const html = list();

    expect(html).toContain("overflow-hidden rounded-card border border-line-1 bg-paper");
    expect(html).toContain("<table");
  });

  it("shows each order's reference in the mono face, the customer with their phone as dialled, when it was placed, how it goes and how they pay", () => {
    const html = list();

    expect(html).toMatch(/font-ref[^"]*"[^>]*><a [^>]*>ORD-000007<\/a>/);
    expect(html).toContain("Nethmi Perera");
    expect(html).toContain("0771234567");
    expect(html).toContain(">08 Nov, 09.30<");
    expect(html).toContain(">Delivery<");
    expect(html).toContain(">Collection<");
    expect(html).toContain(">Bank transfer<");
    expect(html).toContain(">Cash<");
  });

  it("shows the total from the API, formatted, at the right, and never adds anything up (rule R7)", () => {
    const html = list();

    expect(html).toMatch(/text-right font-medium">Rs\. 13,950</);
    expect(html).toContain("Rs. 11,250");
    expect(html).toContain("Rs. 6,000");
    expect(html).not.toContain("31,200");
  });

  it("shows each status as its chip, small, in the lifecycle's words", () => {
    const html = list();

    expect(html).toMatch(/h-6[^"]*bg-paper[^>]*>Placed</);
    expect(html).toMatch(/h-6[^"]*bg-green-tint[^>]*>Confirmed</);
    expect(html).toMatch(/h-6[^"]*bg-clay-tint[^>]*>Cancelled</);
  });

  it("opens each order from its row: the reference is the link and stretches over the row", () => {
    const html = list();

    for (const id of [7, 6, 5]) expect(html).toMatch(new RegExp(`<a [^>]*href="/admin/orders/${id}"[^>]*>`));
    expect(html.match(/after:absolute after:inset-0/g)).toHaveLength(3);
    expect(html.match(/<tr class="[^"]*relative cursor-pointer/g)).toHaveLength(3);
  });

  it("shows the rows in the order the API gave them (newest first)", () => {
    const html = list();

    expect(html.indexOf("ORD-000007")).toBeLessThan(html.indexOf("ORD-000006"));
    expect(html.indexOf("ORD-000006")).toBeLessThan(html.indexOf("ORD-000005"));
  });

  it("ends each row with a chevron on a wide page, and drops it when the rows stack", () => {
    const html = list();

    expect(html.match(/d="m10 6 6 6-6 6"/g)).toHaveLength(3);
    expect(html.match(/<svg class="text-ink-off @max-\[900px\]\/page:hidden"/g)).toHaveLength(3);
  });

  // The quick buttons (decided with the developer on 2026-11-23): the next step of an order, from its row.
  describe("the quick button", () => {
    it("is the order's next step in the words of the order's own page, taken from what the API allows", () => {
      const html = list();

      expect(html).toContain('aria-label="Confirm order, ORD-000007"');
      expect(html).toContain('aria-label="Mark ready, ORD-000006"');
      expect(html.match(/<button type="button"[^>]*aria-label="[^"]*, ORD-/g)).toHaveLength(2);
    });

    it("is not drawn for an order with no move left, and never offers Cancel", () => {
      expect(list([rows[2]])).not.toMatch(/aria-label="[^"]*, ORD-/);
      expect(list([{ ...rows[0], nextStatuses: ["CANCELLED"] }])).not.toMatch(/aria-label="[^"]*, ORD-/);
    });

    it("follows the API's moves and not the status word, so the list repeats no lifecycle rule", () => {
      const html = list([{ ...rows[0], nextStatuses: ["COMPLETED"] }]);

      expect(html).toContain('aria-label="Mark as completed, ORD-000007"');
    });

    it("sits over the row's stretched link, so it acts and the rest of the row opens the order", () => {
      expect(list([rows[0]])).toMatch(/<button type="button"[^>]*class="[^"]*relative z-10/);
    });

    it("shares one notice for the whole list, so it outlasts a row that leaves the view", () => {
      expect(list().match(/role="status"/g)).toHaveLength(1);
    });
  });

  it("tints an order that waits for the owner (Placed) as an appointment request is, and no other", () => {
    expect(list().match(/<tr class="[^"]*bg-amber-tint/g)).toHaveLength(1);
    expect(list([rows[1], rows[2]])).not.toMatch(/<tr class="[^"]*bg-amber-tint/);
  });

  it("prints a name as text, never as markup", () => {
    const html = list([{ ...rows[0], customerName: "<b>Bold</b>" }]);

    expect(html).not.toContain("<b>Bold");
    expect(html).toContain("&lt;b&gt;Bold&lt;/b&gt;");
  });

  it("uses only the v2 look", () => {
    const html = list();

    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase", "hairline", "font-mono", "forest-"]) expect(html, old).not.toContain(old);
  });
});

describe("AdminOrderList, nothing to show", () => {
  it("names the search, and the status with it, so the owner knows what to change", () => {
    const html = renderToStaticMarkup(<AdminOrderList orders={[]} status="READY" q="Nethmi" />);

    expect(html).toContain("No ready orders match &quot;Nethmi&quot;");
    expect(renderToStaticMarkup(<AdminOrderList orders={[]} status={undefined} q="0771" />)).toContain("No orders match &quot;0771&quot;");
  });

  it("says there are no orders yet, and what appears here", () => {
    const html = list([]);

    expect(html).toContain("No orders yet");
    expect(html).toContain("Orders placed through the shop appear here.");
    expect(html).not.toContain("<table");
  });

  it("names the filter when there is one, and still shows the pills", () => {
    const html = list([], "READY");

    expect(html).toContain("No ready orders");
    expect(html).toContain("Try another status, or clear the search.");
    expect(html).toMatch(/<a [^>]*>Dispatched<\/a>/);
  });
});
