import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { CheckoutFormBody, collectionNote } from "@/components/checkout-form";
import type { Cart } from "@/lib/cart";
import type { QuoteState } from "@/lib/use-quote";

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

  it("has the board's sections, in order, with no numbers or capitals", () => {
    const first = html.indexOf("Who the order is for");
    const second = html.indexOf("How you want it");
    const third = html.indexOf("How you want to pay");

    expect(first).toBeGreaterThan(-1);
    expect(second).toBeGreaterThan(first);
    expect(third).toBeGreaterThan(second);
    expect(html).not.toMatch(/\d — |uppercase|tracking-/);
  });

  it("asks for a name, a phone number and an email, with the board's placeholders and the right autofill hints", () => {
    for (const label of ["Full name", "Phone number", "Email"]) {
      expect(html).toContain(`>${label}<`);
    }
    expect(html).toContain('autoComplete="name"');
    expect(html).toContain('autoComplete="tel"');
    expect(html).toContain('autoComplete="email"');
    expect(html).toContain('placeholder="Your name"');
    expect(html).toContain('placeholder="07XXXXXXXX"');
    expect(html).toContain('placeholder="you@example.com"');
  });

  it("has the contact fields in two columns, one on a narrow page, with the email across both", () => {
    expect(html).toContain("grid-cols-2 gap-6 @max-[560px]/page:grid-cols-1");
    expect(html).toContain("col-span-full");
  });

  it("offers to continue as a guest, or to use an account, which leads to log in and back here", () => {
    expect(html).toContain("Continue as guest");
    expect(html).toMatch(/<a [^>]*href="\/account\/login\?next=%2Fcheckout"[^>]*>[\s\S]*Use my account/);
  });

  it("offers delivery and collection as radio pills, delivery first and chosen", () => {
    expect(html).toContain('aria-label="Delivery or collection"');
    expect(html).toMatch(/<input[^>]*type="radio"[^>]*value="DELIVERY"[^>]*checked=""|<input[^>]*checked=""[^>]*value="DELIVERY"/);
    expect(html).toMatch(/Delivery<\/label>/);
    expect(html).toMatch(/Collection<\/label>/);
    expect(html).toContain("has-[:checked]:bg-ink");
  });

  it("asks for the address in a box of three lines, because delivery is chosen to begin with", () => {
    expect(html).toContain(">Delivery address<");
    expect(html).toContain('placeholder="House number, street, town"');
    expect(html).toContain('autoComplete="street-address"');
    expect(html).toMatch(/<textarea[^>]*rows="3"/);
  });

  it("says there is no card payment, and offers cash and bank transfer, cash chosen", () => {
    expect(html).toContain("There is no card payment on this site.");
    expect(html).toContain('aria-label="Payment preference"');
    expect(html).toMatch(/Cash<\/label>/);
    expect(html).toMatch(/Bank transfer<\/label>/);
    expect(html).toMatch(/<input[^>]*type="radio"[^>]*value="CASH"[^>]*checked=""|<input[^>]*checked=""[^>]*value="CASH"/);
  });

  it("asks 'Anything we should know?' and marks it optional with its placeholder", () => {
    expect(html).toContain(">Anything we should know?<");
    expect(html).toContain('placeholder="Optional"');
    expect(html).toContain('name="notes"');
  });

  it("does not write down a price or a fee for the options: they come from the API", () => {
    expect(html).not.toContain("Island-wide");
    expect(html).not.toMatch(/Rs\. ?\d/);
  });

  it("has the summary beside the form, with a Place order button", () => {
    expect(html).toContain("Your order");
    expect(html).toMatch(/>Place order</);
  });

  it("turns off the browser's own checks, because the form checks and the API checks again", () => {
    expect(html).toMatch(/<form[^>]*noValidate/);
  });

  it("has no first-round tokens", () => {
    expect(html).not.toMatch(/espresso|champagne|hairline|font-display|sand-/);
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

  it("still has the delivery, payment, notes and summary sections", () => {
    expect(html).toContain("How you want it");
    expect(html).toContain("How you want to pay");
    expect(html).toContain("Anything we should know?");
    expect(html).toContain("Your order");
  });
});

// What the green note under Collection says about the fee: only what the API's quote says, and nothing about the fee until it has.
describe("collectionNote", () => {
  const quote = (deliveryFee: string): QuoteState => ({
    status: "ready",
    quote: { fulfilmentType: "COLLECTION", items: [], subtotal: "3750.00", deliveryFee, total: "3750.00", canOrder: true },
  });

  it("says only that we will call, until the API has answered", () => {
    expect(collectionNote({ status: "loading", previous: null })).toBe("We will call you when it is ready to collect.");
    expect(collectionNote({ status: "error", message: "x" })).toBe("We will call you when it is ready to collect.");
  });

  it("says there is no delivery fee when the API says so, and the fee when there is one", () => {
    expect(collectionNote(quote("0.00"))).toBe("No delivery fee. We will call you when it is ready to collect.");
    expect(collectionNote(quote("150.00"))).toBe("Rs. 150 delivery fee. We will call you when it is ready to collect.");
  });
});

