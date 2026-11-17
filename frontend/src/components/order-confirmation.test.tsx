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
  it("says the order is placed and shows the reference and its status", () => {
    const html = renderToStaticMarkup(<OrderConfirmation order={DELIVERY} />);

    expect(html).toMatch(/<h1[^>]*>Order placed</);
    expect(html).toContain("Reference");
    expect(html).toContain("ORD-000123");
    expect(html).toContain(">Placed<");
  });

  it("says we will call, on the number as people dial it", () => {
    const html = renderToStaticMarkup(<OrderConfirmation order={DELIVERY} />);

    expect(html).toContain("We will call you on 0771234567 to confirm before dispatch. Keep your reference number.");
    expect(html).not.toContain("94771234567");
  });

  it("does not talk about dispatch for an order that will be collected", () => {
    const html = renderToStaticMarkup(<OrderConfirmation order={{ ...DELIVERY, fulfilmentType: "COLLECTION" }} />);

    expect(html).toContain("We will call you on 0771234567 to confirm before it is ready. Keep your reference number.");
    expect(html).not.toContain("dispatch");
  });

  it("shows the bank details, and the order number as the reference, for a bank transfer once the owner has set them up", () => {
    const html = renderToStaticMarkup(
      <OrderConfirmation order={{ ...DELIVERY, paymentPreference: "BANK_TRANSFER", bankTransferDetails: BANK_DETAILS }} />,
    );

    expect(html).toContain("Bank transfer details");
    expect(html).toContain("Test Bank PLC");
    expect(html).toContain("Account name: Hale Test Account");
    expect(html).toContain("Account no: 000123456");
    expect(html).toContain("Use ORD-000123 as the payment reference.");
  });

  it("says we will give the bank details when we call, if they are not set up yet", () => {
    const html = renderToStaticMarkup(<OrderConfirmation order={{ ...DELIVERY, paymentPreference: "BANK_TRANSFER" }} />);

    expect(html).toContain("Bank transfer details");
    expect(html).toContain("We will give you the bank details when we call to confirm.");
  });

  it("shows no bank box for a cash order", () => {
    const html = renderToStaticMarkup(<OrderConfirmation order={DELIVERY} />);

    expect(html).not.toContain("Bank transfer details");
  });

  it("leads back to the shop", () => {
    const html = renderToStaticMarkup(<OrderConfirmation order={DELIVERY} />);

    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>Continue shopping</);
  });

  it("offers Track this order as the main button, which opens the track page with the reference already in", () => {
    const html = renderToStaticMarkup(<OrderConfirmation order={DELIVERY} />);

    expect(html).toMatch(/<a [^>]*href="\/track\?ref=ORD-000123"[^>]*>Track this order</);
    expect(html.indexOf("Track this order")).toBeLessThan(html.indexOf("Continue shopping"));
    expect(html).toMatch(/<a [^>]*class="[^"]*bg-espresso-900[^"]*"[^>]*>Track this order</);
  });

  it("shows the status as the designed chip with its dot", () => {
    const html = renderToStaticMarkup(<OrderConfirmation order={DELIVERY} />);

    expect(html).toContain("size-[5px]");
    expect(html).toContain("h-[26px]");
  });

  it("does not repeat anything private in the address of any link", () => {
    const html = renderToStaticMarkup(<OrderConfirmation order={DELIVERY} />);

    expect(html).not.toMatch(/href="[^"]*(0771234567|94771234567|Galle)/);
  });
});
