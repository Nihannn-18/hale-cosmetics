import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminOrderDetail } from "@/components/admin-order-detail";
import type { AdminOrder } from "@/lib/admin-orders";
import { stepsReached } from "@/lib/order-fixtures";

function order(overrides: Partial<AdminOrder> = {}): AdminOrder {
  return {
    id: 7,
    orderNo: "ORD-000007",
    status: "CONFIRMED",
    fulfilmentType: "DELIVERY",
    paymentPreference: "BANK_TRANSFER",
    customer: { id: 3, fullName: "Nethmi Perera", phone: "94771234567", email: "nethmi@example.lk" },
    deliveryAddress: "12 Galle Road, Panadura",
    notes: "Please call before delivery",
    items: [
      { productName: "Alpha Arbutin Serum", unitPrice: "2000.00", quantity: 2, lineTotal: "4000.00" },
      { productName: "Pimple Care Cream", unitPrice: "3000.00", quantity: 1, lineTotal: "3000.00" },
    ],
    subtotal: "7000.00",
    deliveryFee: "450.00",
    total: "7450.00",
    steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CONFIRMED: "2026-11-09T04:00:00Z" }),
    nextStatuses: ["DISPATCHED", "CANCELLED"],
    createdAt: "2026-11-08T04:00:00Z",
    ...overrides,
  };
}

const detail = (o = order()) => renderToStaticMarkup(<AdminOrderDetail order={o} actions={<p>the buttons</p>} />);

// The order screen of the dashboard design: back link, who and when, the stepper, the lines and the totals.
describe("AdminOrderDetail header", () => {
  it("leads back to the list", () => {
    expect(detail()).toMatch(/<a [^>]*href="\/admin\/orders"[^>]*>← Orders</);
  });

  it("shows the reference, the customer's name, and when and how the order goes", () => {
    const html = detail();

    expect(html).toMatch(/font-mono[^"]*"[^>]*>ORD-000007</);
    expect(html).toMatch(/<h2[^>]*>Nethmi Perera<\/h2>/);
    expect(html).toContain("Placed 08 Nov 2026 · Delivery · Bank transfer");
  });

  it("words a collection order paid in cash as the design's line does", () => {
    const html = detail(order({ fulfilmentType: "COLLECTION", paymentPreference: "CASH", deliveryAddress: undefined }));

    expect(html).toContain("Placed 08 Nov 2026 · Collection · Cash");
  });

  it("shows what the page was given to put beside it (the buttons)", () => {
    expect(detail()).toContain("the buttons");
  });

  it("does not offer to create an invoice: invoices come with phase 6", () => {
    expect(detail()).not.toMatch(/invoice/i);
  });
});

describe("AdminOrderDetail customer", () => {
  it("shows what the owner needs to get in touch and to deliver: phone as people dial it, email, address and notes", () => {
    const html = detail();

    expect(html).toContain("0771234567");
    expect(html).not.toContain("94771234567");
    expect(html).toContain("nethmi@example.lk");
    expect(html).toContain("12 Galle Road, Panadura");
    expect(html).toContain("Please call before delivery");
    for (const label of ["Phone", "Email", "Delivery address", "Notes"]) expect(html).toContain(`>${label}<`);
  });

  it("has no delivery address for a collection order, and no notes when there are none", () => {
    const html = detail(order({ fulfilmentType: "COLLECTION", deliveryAddress: undefined, notes: undefined }));

    expect(html).not.toContain("Delivery address");
    expect(html).not.toContain(">Notes<");
    expect(html).toContain(">Phone<");
  });
});

describe("AdminOrderDetail stepper", () => {
  it("draws the steps a delivery order can pass, with their dates, and never Ready", () => {
    const html = detail();

    for (const label of ["Placed", "Confirmed", "Dispatched", "Completed"]) expect(html).toContain(label);
    expect(html).not.toContain(">Ready<");
    expect(html).toContain("08 Nov");
    expect(html).toContain("09 Nov");
  });

  it("draws the stepper at the dashboard's wider spacing, not the shop's", () => {
    const html = detail();

    expect(html).toContain("flex-[1_1_110px]");
    expect(html).not.toContain("flex-[1_1_90px]");
  });

  it("draws Ready and not Dispatched for a collection order", () => {
    const html = detail(order({ fulfilmentType: "COLLECTION" }));

    expect(html).toContain("Ready");
    expect(html).not.toContain("Dispatched");
  });

  it("ends a cancelled order in clay", () => {
    const html = detail(
      order({
        status: "CANCELLED",
        steps: stepsReached({ PLACED: "2026-11-08T04:00:00Z", CANCELLED: "2026-11-09T04:00:00Z" }),
        nextStatuses: [],
      }),
    );

    expect(html).toContain("bg-clay-500");
  });
});

describe("AdminOrderDetail lines and totals", () => {
  it("lists each line with its quantity, unit price and line total, as the API gave them", () => {
    const html = detail();

    expect(html).toContain("Alpha Arbutin Serum");
    expect(html).toContain("Pimple Care Cream");
    expect(html).toContain("Rs. 2,000");
    expect(html).toContain("Rs. 4,000");
    expect(html).toContain("Rs. 3,000");
    expect(html).toMatch(/<td[^>]*>2<\/td>/);
  });

  it("is a table a screen reader can read, with column names", () => {
    const html = detail();

    expect(html).toContain("<table");
    for (const column of ["Item", "Quantity", "Unit price", "Total"]) expect(html).toMatch(new RegExp(`<th[^>]*>${column}</th>`));
  });

  it("shows the subtotal, the delivery fee and the total from the API, and adds nothing up", () => {
    const html = detail();

    expect(html).toContain("Rs. 7,000");
    expect(html).toContain("Rs. 450");
    expect(html).toContain("Rs. 7,450");
    expect(html.indexOf("Subtotal")).toBeLessThan(html.indexOf("Delivery fee"));
    // "Total" is also a (hidden) column name above, so the totals block's own is the last one.
    expect(html.indexOf("Delivery fee")).toBeLessThan(html.lastIndexOf("Total"));
  });

  it("has no delivery line for a collection order", () => {
    const html = detail(order({ fulfilmentType: "COLLECTION", deliveryFee: "0.00", total: "7000.00", deliveryAddress: undefined }));

    expect(html).not.toContain("Delivery fee");
    expect(html).toContain("Subtotal");
  });

  it("has no discount line, because v1 has no discounts, and never a profit figure (rule R6)", () => {
    const html = detail();

    expect(html).not.toMatch(/discount/i);
    expect(html).not.toMatch(/profit|margin/i);
  });
});
