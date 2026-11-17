import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CheckoutFormBody } from "@/components/checkout-form";
import type { Cart } from "@/lib/cart";

// The form uses the router, and there is none outside Next.js, so these tests give it a stand-in.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {} }),
}));

const CART: Cart = {
  lines: [
    { product: { id: 4, name: "Alpha Arbutin Serum", sizeLabel: "15 ml", categoryName: "Serums", packagingType: "DROPPER", imageUrl: null, imageAlt: null }, quantity: 2 },
  ],
};

describe("CheckoutFormBody for a visitor", () => {
  const html = renderToStaticMarkup(<CheckoutFormBody cart={CART} account={null} />);

  it("has the design's three sections, in order", () => {
    const first = html.indexOf("1 — Contact");
    const second = html.indexOf("2 — Delivery or collection");
    const third = html.indexOf("3 — Payment");

    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(first);
    expect(third).toBeGreaterThan(second);
  });

  it("asks for a name, a phone number and an email, with the right autofill hints", () => {
    for (const label of ["Full name", "Phone number", "Email"]) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).toContain('autoComplete="name"');
    expect(html).toContain('autoComplete="tel"');
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain('placeholder="07x xxx xxxx"');
  });

  it("offers to continue as a guest, or to use an account, which leads to log in and back here", () => {
    expect(html).toContain("Continue as guest");
    expect(html).toMatch(/<a [^>]*href="\/account\/login\?next=%2Fcheckout"[^>]*>[\s\S]*Use my account/);
  });

  it("offers delivery and collection, as radio choices, delivery first and chosen", () => {
    expect(html).toContain('role="radiogroup"');
    expect(html).toMatch(/<input[^>]*type="radio"[^>]*value="DELIVERY"[^>]*checked=""|<input[^>]*checked=""[^>]*value="DELIVERY"/);
    expect(html).toContain(">Delivery<");
    expect(html).toContain(">Collection<");
  });

  it("asks for the address, because delivery is chosen to begin with", () => {
    expect(html).toContain(">Address<");
    expect(html).toContain('placeholder="Street, city"');
    expect(html).toContain('autoComplete="street-address"');
  });

  it("offers cash on delivery and bank transfer, with the design's notes, cash chosen", () => {
    expect(html).toContain("Cash on delivery");
    expect(html).toContain("Pay the courier or at collection");
    expect(html).toContain("Bank transfer");
    expect(html).toContain("Details sent with your confirmation");
    expect(html).toMatch(/<input[^>]*type="radio"[^>]*value="CASH"[^>]*checked=""|<input[^>]*checked=""[^>]*value="CASH"/);
  });

  it("does not write down a price or a fee for the options: they come from the API, and wait until they have", () => {
    expect(html).not.toContain("Island-wide");
    expect(html).not.toContain("Colombo studio");
    expect(html).not.toMatch(/Rs\. ?\d/);
  });

  it("has the order summary beside the form, with a Place order button", () => {
    expect(html).toContain("Order summary");
    expect(html).toMatch(/>Place order</);
  });

  it("turns off the browser's own checks, because the form checks and the API checks again", () => {
    expect(html).toMatch(/<form[^>]*noValidate/);
  });
});

describe("CheckoutFormBody for a logged-in customer", () => {
  const html = renderToStaticMarkup(
    <CheckoutFormBody cart={CART} account={{ fullName: "Nimali Perera", email: "nimali@example.lk" }} />,
  );

  it("says who the order is for, instead of asking for contact details", () => {
    expect(html).toContain("Ordering as");
    expect(html).toContain("Nimali Perera");
    expect(html).toContain("nimali@example.lk");
    expect(html).not.toContain(">Full name<");
    expect(html).not.toContain(">Phone number<");
    expect(html).not.toContain("Continue as guest");
  });

  it("still has the delivery, payment and summary sections", () => {
    expect(html).toContain("2 — Delivery or collection");
    expect(html).toContain("3 — Payment");
    expect(html).toContain("Order summary");
  });
});
