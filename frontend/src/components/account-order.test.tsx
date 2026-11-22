import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AccountOrder, addressHeading } from "@/components/account-order";
import { anOrder, stepsReached } from "@/lib/order-fixtures";

const COMPLETED = anOrder({
  orderNo: "ORD-000119",
  status: "COMPLETED",
  paymentPreference: "BANK_TRANSFER",
  items: [
    { productName: "Alpha Arbutin Serum", unitPrice: "2000.00", quantity: 2, lineTotal: "4000.00" },
    { productName: "SPF Cream", unitPrice: "1000.00", quantity: 1, lineTotal: "1000.00" },
  ],
  subtotal: "5000.00",
  deliveryFee: "400.00",
  total: "5400.00",
  steps: stepsReached({
    PLACED: "2026-11-02T04:35:00Z",
    CONFIRMED: "2026-11-02T08:00:00Z",
    DISPATCHED: "2026-11-03T04:00:00Z",
    COMPLETED: "2026-11-04T09:00:00Z",
  }),
  createdAt: "2026-11-02T04:35:00Z",
});

// One of the customer's own orders (Public-v2-Booking, "Order detail").
describe("AccountOrder", () => {
  const html = renderToStaticMarkup(<AccountOrder order={COMPLETED} />);

  it("has a way back to the account, then the reference as the page's one heading, in the mono face", () => {
    expect(html).toMatch(/<a[^>]*href="\/account"[^>]*>[\s\S]*?Your account<\/a>/);
    expect(html).toMatch(/<h1[^>]*font-ref[^>]*>ORD-000119<\/h1>/);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html.indexOf("Your account")).toBeLessThan(html.indexOf("<h1"));
  });

  it("says when it was placed and how it was sent and paid for, with the status as a chip", () => {
    expect(html).toContain("Placed 02 Nov 2026 · Delivery · Bank transfer");
    expect(html).toContain(">Completed<");
    expect(renderToStaticMarkup(<AccountOrder order={anOrder({ fulfilmentType: "COLLECTION", paymentPreference: "CASH", deliveryAddress: undefined })} />)).toContain(
      "· Collection · Cash",
    );
  });

  it("draws the order's timeline, with only the steps a delivery can pass", () => {
    expect(html).toContain(">Dispatched<");
    expect(html).not.toContain(">Ready<");
  });

  it("lists what was ordered with the API's line totals, each as a quantity times its price", () => {
    expect(html).toContain("What you ordered");
    expect(html).toContain("2 × Rs. 2,000");
    expect(html).toContain("Rs. 4,000");
    expect(html).toContain("1 × Rs. 1,000");
    expect(html.match(/<li/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("shows the totals the API sent and adds nothing up (rule R7)", () => {
    expect(html).toContain("Rs. 5,000");
    expect(html).toContain("Rs. 400");
    expect(html).toContain("Rs. 5,400");
    expect(renderToStaticMarkup(<AccountOrder order={{ ...COMPLETED, total: "5399.00" }} />)).toContain("Rs. 5,399");
  });

  it("says there is no delivery fee when the API's fee is nothing", () => {
    const free = renderToStaticMarkup(<AccountOrder order={{ ...COMPLETED, deliveryFee: "0.00", total: "5000.00" }} />);

    expect(free).toContain("No delivery fee");
  });

  it("shows the phone number as it is dialled here and the address as it was typed", () => {
    expect(html).toContain("0771234567");
    expect(html).toContain("12 Galle Road, Panadura");
    expect(html).not.toContain("94771234567");
  });

  it("links to the order's tracking page with its reference", () => {
    expect(html).toMatch(/<a[^>]*href="\/track\?ref=ORD-000119"[^>]*>Track this order<\/a>/);
  });

  it("claims no payment: the order records what the customer chose, and only an invoice records a payment", () => {
    expect(html).not.toContain("Paid by bank transfer");
    expect(html).not.toContain("Received");
  });

  it("gives the timeline's card less side padding on a phone, or the step names (Confirmed, Dispatched, Completed) run into each other", () => {
    expect(html).toContain("@max-[560px]/page:px-2");
  });

  it("stacks its two columns below 900 px of the page", () => {
    expect(html).toContain("@max-[900px]/page:grid-cols-[minmax(0,1fr)]");
  });

  it("uses only the v2 look", () => {
    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase"]) expect(html).not.toContain(old);
  });
});

describe("addressHeading", () => {
  it("is the board's 'Where it went' for a finished delivery", () => {
    expect(addressHeading({ fulfilmentType: "DELIVERY", status: "COMPLETED" })).toBe("Where it went");
  });

  it("says where it goes while the delivery is still to come", () => {
    for (const status of ["PLACED", "CONFIRMED", "DISPATCHED"] as const) expect(addressHeading({ fulfilmentType: "DELIVERY", status })).toBe("Where it goes");
  });

  it("names the contact number for a collection, which has no address", () => {
    expect(addressHeading({ fulfilmentType: "COLLECTION", status: "READY" })).toBe("Your contact number");
    const collection = renderToStaticMarkup(<AccountOrder order={anOrder({ fulfilmentType: "COLLECTION", status: "READY", deliveryAddress: undefined })} />);
    expect(collection).toContain("Your contact number");
    expect(collection).not.toContain("Where it");
  });
});
