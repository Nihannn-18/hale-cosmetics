import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { primaryButton } from "@/components/button-styles";
import { FeaturedProducts, HomeContact, HomeHero, SignInChoices } from "@/components/home-sections";
import type { Product } from "@/lib/catalogue";

function product(id: number): Product {
  return {
    id,
    name: `Product ${id}`,
    description: null,
    howToUse: null,
    sizeLabel: "15 ml",
    price: "2000.00",
    categoryId: 1,
    categoryName: "Serums",
    packagingType: "DROPPER",
    imageUrl: null,
    imageAlt: null,
    inStock: true,
  };
}

// The front door at "/". It replaces the phase 1 holding page. Everything a visitor needs is one click away:
// the shop, the treatments, and a sign in for customers and for the owner.
describe("HomeHero", () => {
  it("is the page's one heading and says what Hale is", () => {
    const html = renderToStaticMarkup(<HomeHero />);

    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain("Elevating your natural beauty.");
  });

  it("links to the shop and to the treatments", () => {
    const html = renderToStaticMarkup(<HomeHero />);

    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>Shop skincare</);
    expect(html).toMatch(/<a [^>]*href="\/treatments"[^>]*>View treatments</);
  });

  it("has one primary button, the shop, and the treatments link is the quieter one", () => {
    const html = renderToStaticMarkup(<HomeHero />);

    const shopLink = html.match(/<a [^>]*href="\/shop"[^>]*>/)?.[0] ?? "";
    const treatmentsLink = html.match(/<a [^>]*href="\/treatments"[^>]*>/)?.[0] ?? "";

    expect(html.split(primaryButton).length - 1).toBe(1);
    expect(shopLink).toContain(primaryButton);
    expect(treatmentsLink).not.toContain(primaryButton);
  });
});

describe("SignInChoices", () => {
  it("offers a customer log in, creating an account, and the owner's sign in, each as a real link", () => {
    const html = renderToStaticMarkup(<SignInChoices />);

    expect(html).toMatch(/<a [^>]*href="\/account\/login"[^>]*>Log in</);
    expect(html).toMatch(/<a [^>]*href="\/account\/register"[^>]*>Create an account</);
    expect(html).toMatch(/<a [^>]*href="\/admin\/login"[^>]*>Owner sign in</);
  });

  it("names the two kinds of sign in so nobody has to guess which one is theirs", () => {
    const html = renderToStaticMarkup(<SignInChoices />);

    expect(html).toContain("Sign in");
    expect(html).toMatch(/<h3[^>]*>Customers</);
    expect(html).toMatch(/<h3[^>]*>Owner and staff</);
  });

  it("says an account is optional", () => {
    expect(renderToStaticMarkup(<SignInChoices />)).toContain("optional");
  });

  it("has no primary button, so the shop stays the one main action on the page", () => {
    expect(renderToStaticMarkup(<SignInChoices />)).not.toContain(primaryButton);
  });
});

describe("FeaturedProducts", () => {
  it("shows each product as a link to its page, under a heading and with a link to the whole shop", () => {
    const html = renderToStaticMarkup(<FeaturedProducts products={[product(3), product(7)]} />);

    expect(html).toContain("From the shop");
    expect(html).toContain('href="/shop/3"');
    expect(html).toContain('href="/shop/7"');
    expect(html).toContain("Rs. 2,000");
    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>See all products</);
  });

  it("shows nothing at all, not even the heading, when there are no products to show", () => {
    expect(renderToStaticMarkup(<FeaturedProducts products={[]} />)).toBe("");
  });
});

describe("HomeContact", () => {
  it("shows the confirmed phone number and a WhatsApp link, and no address or opening hours", () => {
    const html = renderToStaticMarkup(<HomeContact />);

    expect(html).toContain("0777654756");
    expect(html).toContain('href="https://wa.me/94777654756"');
    expect(html).not.toMatch(/placeholder|opening hours|@/i);
  });
});
