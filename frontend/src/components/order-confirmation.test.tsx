import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { OrderConfirmation } from "@/components/order-confirmation";
import { stepsReached } from "@/lib/order-fixtures";
import type { OrderResponse } from "@/lib/orders";

const DELIVERY: OrderResponse = {
  orderNo: "ORD-000123",
  status: "PLACED",
  fulfilmentType: "DELIVERY",
  paymentPreference: "CASH",
  customerPhone: "94771234567",
  deliveryAddress: "12 Galle Road, Panadura",
  items: [{ productName: "Alpha Arbutin Serum", unitPrice: "2000.00", quantity: 2, lineTotal: "4000.00" }],
  subtotal: "4000.00",
  deliveryFee: "450.00",
  total: "4450.00",
  steps: stepsReached({ PLACED: "2026-11-20T04:35:00Z" }),
  createdAt: "2026-11-20T04:35:00Z",
};

const BANK_DETAILS = {
  bank: "Test Bank PLC",
  accountName: "Hale Test Account",
  accountNumber: "000123456",
  note: "Use ORD-000123 as the payment reference.",
};

describe("OrderConfirmation", () => {
  const html = renderToStaticMarkup(<OrderConfirmation order={DELIVERY} />);

  it("says the order is placed, with the tick, the reference in the mono face, and the status as a chip", () => {
    expect(html).toMatch(/<h1[^>]*>Order placed</);
    expect(html).toContain("size-[84px]");
    expect(html).toMatch(/<div class="[^"]*font-ref[^"]*">ORD-000123</);
    expect(html).toMatch(/<span class="[^"]*bg-amber-tint text-amber[^"]*">Placed</);
  });

  it("says we will call to confirm, in the board's words, and where to find the reference", () => {
    expect(html).toContain("We will call you to confirm it. Keep the reference above — it is how you check where the order is.");
  });

  it("lists what was ordered with the API's line totals, the delivery fee and the API's total", () => {
    expect(html).toContain("What you ordered");
    expect(html).toContain("2 × Alpha Arbutin Serum");
    expect(html).toContain("Rs. 4,000");
    expect(html).toContain("Rs. 450");
    expect(html).toContain("Rs. 4,450");
  });

  it("says No delivery fee for a collection order", () => {
    const collection = renderToStaticMarkup(<OrderConfirmation order={{ ...DELIVERY, fulfilmentType: "COLLECTION", deliveryFee: "0.00", total: "4000.00" }} />);

    expect(collection).toContain("No delivery fee");
  });

  it("shows the bank details as a table, with the order number to quote, for a bank transfer once the owner has set them up", () => {
    const bank = renderToStaticMarkup(
      <OrderConfirmation order={{ ...DELIVERY, paymentPreference: "BANK_TRANSFER", bankTransferDetails: BANK_DETAILS }} />,
    );

    expect(bank).toContain("Bank transfer details");
    expect(bank).toMatch(/Account name<\/th><td[^>]*>Hale Test Account/);
    expect(bank).toMatch(/Account number<\/th><td[^>]*>000123456/);
    expect(bank).toMatch(/Bank and branch<\/th><td[^>]*>Test Bank PLC/);
    expect(bank).toMatch(/Reference to use<\/th><td[^>]*>ORD-000123/);
    expect(bank).toContain("Use ORD-000123 as the payment reference.");
    expect(bank).toContain("bg-paper-3");
  });

  it("says we will call with the bank details, if they are not set up yet", () => {
    const none = renderToStaticMarkup(<OrderConfirmation order={{ ...DELIVERY, paymentPreference: "BANK_TRANSFER" }} />);

    expect(none).toContain("Paying by bank transfer");
    expect(none).toContain("We will call you with the bank details.");
    expect(none).not.toContain("Account name");
  });

  it("shows no bank box for a cash order", () => {
    expect(html).not.toContain("Bank transfer");
    expect(html).not.toContain("Paying by bank transfer");
  });

  it("offers Track this order first, which opens the track page with the reference already in, then Continue shopping", () => {
    expect(html).toMatch(/<a [^>]*href="\/track\?ref=ORD-000123"[^>]*>Track this order</);
    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>Continue shopping</);
    expect(html.indexOf("Track this order")).toBeLessThan(html.indexOf("Continue shopping"));
    expect(html).toMatch(/<a [^>]*class="[^"]*border-ink[^"]*"[^>]*>Continue shopping/);
  });

  it("does not repeat anything private in the address of any link", () => {
    expect(html).not.toMatch(/href="[^"]*(0771234567|94771234567|Galle)/);
    expect(html).not.toContain("94771234567");
  });

  it("is centred in a column of 760 px, with no first-round tokens", () => {
    expect(html).toContain("max-w-[760px]");
    expect(html).not.toMatch(/espresso|champagne|font-display|uppercase|sand-/);
  });
});
