import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminOrderDetail } from "@/components/admin-order-detail";
import type { AdminOrder } from "@/lib/admin-orders";
import type { InvoiceStatus } from "@/lib/invoices";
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

const detail = (o = order(), invoiceStatus: InvoiceStatus | null = null) =>
  renderToStaticMarkup(<AdminOrderDetail order={o} invoiceStatus={invoiceStatus} actions={<p>the buttons</p>} />);

// One order (Admin-v2-Core, "Order detail"): a way back, the reference with when it was placed and how, the chips; on the left what was
// ordered and the history; on the right the customer and delivery, and what the owner can do.
describe("AdminOrderDetail header", () => {
  it("has a way back to the Orders list, and no first-round arrow", () => {
    const html = detail();

    expect(html).toMatch(/<a [^>]*href="\/admin\/orders"[^>]*>[\s\S]*?Orders<\/a>/);
    expect(html).not.toContain("←");
  });

  it("shows the reference in the mono face, and when it was placed and how it goes and is paid for", () => {
    const html = detail();

    expect(html).toMatch(/font-ref[^"]*">ORD-000007<\/div>/);
    expect(html).toContain("Placed 08 Nov 2026, 09.30 · Delivery · Bank transfer");
  });

  it("has no heading of its own: the top bar's title is the page's one h1", () => {
    expect(detail()).not.toContain("<h1");
  });

  it("shows the order's status as a chip, and the invoice's status beside it only when there is an invoice (an order is not a payment, R4)", () => {
    expect(detail()).toMatch(/h-\[30px\][^"]*bg-green-tint[^>]*>Confirmed</);
    expect(detail().match(/h-\[30px\]/g)).toHaveLength(1);
    const withInvoice = detail(order(), "UNPAID");

    expect(withInvoice.match(/h-\[30px\]/g)).toHaveLength(2);
    expect(withInvoice).toMatch(/bg-amber-tint[^>]*>Unpaid</);
    expect(withInvoice.indexOf(">Unpaid<")).toBeLessThan(withInvoice.indexOf(">Confirmed<"));
  });
});

describe("AdminOrderDetail, what was ordered", () => {
  it("lists each line with the unit price, the quantity and the line total, the API's own figures", () => {
    const html = detail();

    expect(html).toMatch(/<h2[^>]*>What was ordered<\/h2>/);
    for (const heading of ["Product", "Unit", "Qty", "Line"]) expect(html, heading).toContain(`>${heading}</th>`);
    expect(html).toContain("Alpha Arbutin Serum");
    expect(html).toContain("Rs. 2,000");
    expect(html).toContain("Rs. 4,000");
    expect(html).toContain("Pimple Care Cream");
    expect(html).toContain("Rs. 3,000");
  });

  it("shows the totals the API sent and adds nothing up (rule R7)", () => {
    const html = detail();

    expect(html).toContain("Rs. 7,000");
    expect(html).toContain("Rs. 450");
    expect(html).toMatch(/text-\[17px\] font-semibold"><span>Total<\/span><span>Rs\. 7,450<\/span>/);
    expect(detail(order({ total: "7449.00" }))).toContain("Rs. 7,449");
  });

  it("shows no delivery line for a collection order, and no discount line for any: an order has no discount", () => {
    const collection = detail(order({ fulfilmentType: "COLLECTION", deliveryFee: "0.00", total: "7000.00", deliveryAddress: undefined }));

    expect(collection).not.toContain(">Delivery<");
    expect(detail()).not.toContain("Discount");
  });

  it("draws no product pictures: an order carries names and prices, not pictures", () => {
    expect(detail()).not.toContain("<img");
  });
});

describe("AdminOrderDetail, the history", () => {
  it("lists the steps the order has reached, with the time in the mono face, earliest first", () => {
    const html = detail();

    expect(html).toMatch(/<h2[^>]*>History<\/h2>/);
    expect(html).toMatch(/font-ref[^"]*">08 Nov 2026 09\.30<\/span>/);
    expect(html).toContain("Order placed through the shop.");
    expect(html).toContain("Confirmed.");
    expect(html.indexOf("Order placed through the shop.")).toBeLessThan(html.indexOf("Confirmed."));
  });

  it("says nothing of a step that has not been reached", () => {
    expect(detail()).not.toContain("Marked dispatched.");
  });
});

describe("AdminOrderDetail, the customer and what the owner can do", () => {
  it("shows the customer's name, the phone as the owner dials it and the email, under Customer and delivery", () => {
    const html = detail();

    expect(html).toMatch(/<h2[^>]*>Customer and delivery<\/h2>/);
    expect(html).toContain(">Nethmi Perera<");
    expect(html).toContain("0771234567");
    expect(html).toContain("nethmi@example.lk");
  });

  it("shows where it goes, as the customer typed it, and their note", () => {
    const html = detail();

    expect(html).toMatch(/>Deliver to<\/div><div[^>]*>12 Galle Road, Panadura</);
    expect(html).toMatch(/>Their note<\/div><div[^>]*>Please call before delivery</);
  });

  it("says a collection is collected, with no address, and leaves out a note that was not written", () => {
    const html = detail(order({ fulfilmentType: "COLLECTION", deliveryAddress: undefined, notes: undefined }));

    expect(html).toContain("How it goes");
    expect(html).toContain("The customer collects it.");
    expect(html).not.toContain("Deliver to");
    expect(html).not.toContain("Their note");
  });

  it("offers Message on WhatsApp on the customer's card, and a way to the customer", () => {
    const html = detail();

    expect(html).toMatch(/<a href="https:\/\/wa\.me\/94771234567\?text=[^"]*"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>[\s\S]*?Message on WhatsApp<\/a>/);
    expect(decodeURIComponent(html.match(/wa\.me\/94771234567\?text=([^"]*)"/)![1])).toContain("ORD-000007");
    expect(html).toMatch(/<a [^>]*href="\/admin\/customers\/3"[^>]*>Open the customer<\/a>/);
  });

  it("puts What you can do under the customer, holding the buttons it is given", () => {
    const html = detail();

    expect(html).toMatch(/<h2[^>]*>What you can do<\/h2>/);
    expect(html.indexOf("Customer and delivery")).toBeLessThan(html.indexOf("What you can do"));
    expect(html.indexOf("What you can do")).toBeLessThan(html.indexOf("the buttons"));
  });

  it("is two columns on a wide page and one below 900 px of the page", () => {
    const html = detail();

    expect(html).toContain("grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]");
    expect(html).toContain("@max-[900px]/page:grid-cols-1");
  });

  it("prints what the customer wrote as text, never as markup", () => {
    const html = detail(order({ notes: "<script>alert(1)</script>", deliveryAddress: "<b>x</b>" }));

    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>x</b>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("uses only the v2 look", () => {
    const html = detail();

    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase", "hairline", "font-mono", "forest-"]) expect(html, old).not.toContain(old);
  });
});
