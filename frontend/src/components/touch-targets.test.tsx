import { readFileSync } from "node:fs";
import { join } from "node:path";

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CartContent } from "@/components/cart-content";
import { DateTimePicker } from "@/components/date-time-picker";
import { VisitUs } from "@/components/home-sections";
import { QuantityStepper } from "@/components/quantity-stepper";
import { ShopCategories, ShopSearch } from "@/components/shop-filter-bar";
import { SiteFooter } from "@/components/site-footer";

// On a touch screen every control pressed with a finger is at least 44 px (WCAG's own minimum is 24; this project asks for 44). The
// pages ask for it with Tailwind's pointer-coarse variant, which applies only where the main pointer is a finger, so a mouse keeps the
// designs' sizes. The browser journeys measure it for real at 360 px on a touch emulation; these check that each control asks.
const TOUCH = "pointer-coarse:min-h-11";

function tagsWith(html: string, tag: string, text: string): string[] {
  return [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>(?:(?!</${tag}>)[\\s\\S])*?${text}`, "g"))].map((match) => match[0]);
}

describe("touch targets", () => {
  it("make the footer's links 44 px high on a touch screen", () => {
    const html = renderToStaticMarkup(<SiteFooter categories={[{ id: 1, name: "Serums" }]} year={2026} details={{ email: null, addressLines: [], openingHours: [] }} />);

    for (const text of ["Serums", "Treatments", "Track an order", "Owner sign in"]) {
      const link = tagsWith(html, "a", text)[0];
      expect(link, text).toContain(TOUCH);
      expect(link, `${text} (a short word is narrow, so it is 44 px wide as well)`).toContain("pointer-coarse:min-w-11");
    }
  });

  it("make the cart's plus and minus 44 px square on a touch screen", () => {
    const html = renderToStaticMarkup(<QuantityStepper size="small" value={2} onChange={() => {}} label="Alpha Arbutin Serum" />);

    expect(html.match(/pointer-coarse:size-11/g)).toHaveLength(2);
    expect(html).toContain("pointer-coarse:h-11");
  });

  it("do not change the large stepper of the product page, which is big enough already", () => {
    expect(renderToStaticMarkup(<QuantityStepper size="large" value={1} onChange={() => {}} label="x" />)).not.toContain("pointer-coarse");
  });

  it("make the cart page's stepper 44 px on every line (it takes the line out by going down to nothing, so there is no Remove)", () => {
    const html = renderToStaticMarkup(
      <CartContent
        cart={{ lines: [{ product: { id: 4, name: "Alpha Arbutin Serum", sizeLabel: "15 ml", categoryName: "Serums", packagingType: "DROPPER", imageUrl: null, imageAlt: null }, quantity: 1 }] }}
        quote={{ status: "loading", previous: null }}
        onQuantity={() => {}}
        onRetry={() => {}}
      />,
    );

    expect(html).not.toContain(">Remove<");
    expect(tagsWith(html, "button", "−")[0]).toContain("size-11");
    expect(tagsWith(html, "button", "\\+")[0]).toContain("size-11");
  });

  it("make each day of the date picker 44 px square on a touch screen, with the gap between them closed up to make room at 360 px", () => {
    const html = renderToStaticMarkup(<DateTimePicker now={{ date: "2026-11-25", minutes: 12 * 60 }} date="" slot="" onDate={() => {}} onSlot={() => {}} />);

    // 28 days ask for 44 px; the 6 times are 54 px high already
    expect(html.match(/pointer-coarse:min-h-11/g)?.length).toBeGreaterThanOrEqual(28);
    expect(html).toContain("h-[54px]");
    expect(html).toContain("pointer-coarse:gap-px");
    // and on a narrow page the calendar's box gives up its frame and side padding, or the days would be 40 px across
    expect(html).toContain("@max-[560px]/page:border-0 @max-[560px]/page:px-0");
  });

  it("make the treatment page's back link 44 px high on a touch screen", () => {
    // the component writes its own back link at the top of a treatment's page
    const text = readFileSync(join(__dirname, "treatment-detail.tsx"), "utf8");

    expect(text).toMatch(/className="link-draw inline-flex items-center[^"]*pointer-coarse:min-h-11[^"]*"[\s\S]*?Treatments\s*<\/Link>/);
  });

  it("make the email in Visit us 44 px high on a touch screen", () => {
    const html = renderToStaticMarkup(<VisitUs details={{ email: "hello@example.lk", addressLines: ["No. 12"], openingHours: [] }} />);

    expect(tagsWith(html, "a", "hello@example.lk")[0]).toContain(TOUCH);
  });

  it("make the shop's category pills 44 px high on a touch screen, and its search box 48 px high already", () => {
    const pills = renderToStaticMarkup(<ShopCategories categories={[{ id: 1, name: "Serums" }]} filters={{}} />);
    const search = renderToStaticMarkup(<ShopSearch filters={{}} />);

    expect(tagsWith(pills, "a", "Serums")[0]).toContain(TOUCH);
    expect(tagsWith(pills, "a", ">All")[0] ?? tagsWith(pills, "a", "All")[0]).toContain(TOUCH);
    expect(search).toMatch(/<input[^>]*type="search"/);
    expect(search).toContain("h-12");
  });
});
