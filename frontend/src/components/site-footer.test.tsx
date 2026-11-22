import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SiteFooter } from "@/components/site-footer";
import type { BusinessDetails } from "@/lib/business-details";

const NONE: BusinessDetails = { email: null, addressLines: [], openingHours: [] };

const footer = (details: BusinessDetails = NONE, categories = [{ id: 1, name: "Serums" }, { id: 2, name: "Sun care" }]) =>
  renderToStaticMarkup(<SiteFooter categories={categories} year={2026} details={details} />);

// The footer of the v2 design (Public-v2-Landing-1440): graphite, white, four columns (the logo and a line about the business, Shop,
// Hale, Talk to us) and a ruled line with the name and the owner's sign in.
describe("SiteFooter", () => {
  it("is graphite with white text, and says what the business does in one line", () => {
    const html = footer();

    expect(html).toMatch(/^<footer[^>]*bg-graphite[^>]*text-paper/);
    expect(html).toContain("Skincare for everyday use, and aesthetic treatments by appointment.");
    expect(html).toContain("logo-white.png");
  });

  it("has four columns on a wide page, two on a narrower one and one on a phone (measured on the page, not the screen)", () => {
    const html = footer();

    expect(html).toContain("grid-cols-[2fr_1fr_1fr_1.4fr]");
    expect(html).toContain("@max-[900px]/page:grid-cols-2");
    expect(html).toContain("@max-[560px]/page:grid-cols-1");
  });

  it("lists the shop's categories under Shop, each a link into the shop", () => {
    const html = footer();

    expect(html).toMatch(/<nav aria-label="Shop"/);
    expect(html).toMatch(/<a [^>]*href="\/shop\?category=1"[^>]*>Serums</);
    expect(html).toMatch(/<a [^>]*href="\/shop\?category=2"[^>]*>Sun care</);
  });

  it("lists Treatments, Consultation and Track an order under Hale", () => {
    const html = footer();

    expect(html).toMatch(/<nav aria-label="Hale"/);
    expect(html).toMatch(/<a [^>]*href="\/treatments"[^>]*>Treatments</);
    expect(html).toMatch(/<a [^>]*href="\/consultation"[^>]*>Consultation</);
    expect(html).toMatch(/<a [^>]*href="\/track"[^>]*>Track an order</);
  });

  it("leaves the Shop column out when the API has no categories", () => {
    expect(footer(NONE, [])).not.toContain('aria-label="Shop"');
  });

  it("has the phone number, a Message on WhatsApp link and nothing the owner has not set", () => {
    const html = footer();

    expect(html).toContain("0777654756");
    expect(html).toMatch(/<a [^>]*href="https:\/\/wa\.me\/94777654756"[^>]*>Message on WhatsApp</);
    expect(html).not.toContain("mailto:");
  });

  it("adds the email and the address under Talk to us when the owner has set them", () => {
    const html = footer({ email: "hello@example.lk", addressLines: ["12 Galle Road", "Colombo 03"], openingHours: [] });

    expect(html).toMatch(/<a [^>]*href="mailto:hello@example.lk"[^>]*>hello@example\.lk</);
    expect(html).toContain("12 Galle Road");
    expect(html).toContain("Colombo 03");
  });

  it("links to the owner's sign in from every public page, because no other page does", () => {
    expect(footer()).toMatch(/<a [^>]*href="\/admin\/login"[^>]*>Owner sign in</);
  });

  it("has the copyright line and the name of the business above a hairline", () => {
    const html = footer();

    expect(html).toContain("© 2026 HALE Cosmetics &amp; Aesthetics");
    expect(html).toContain("border-t border-paper/16");
  });

  it("has links of 16 px that draw their underline and are 44 px high on a touch screen", () => {
    const html = footer();

    expect(html).toContain("link-draw");
    expect(html).toContain("pointer-coarse:min-h-11");
  });

  it("is sentence case and has no first-round tokens", () => {
    const html = footer();

    expect(html).not.toMatch(/uppercase|tracking-|espresso|champagne|font-script|font-display/);
  });
});
