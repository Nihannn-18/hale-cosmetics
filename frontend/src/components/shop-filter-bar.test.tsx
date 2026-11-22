import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ShopCategories, ShopCount, ShopSearch } from "@/components/shop-filter-bar";

const CATEGORIES = [
  { id: 1, name: "Serums" },
  { id: 2, name: "Sun care" },
];

// The shop's search and category pills (Public-v2-Shopping, "Shop"). Both live in the address, so a view can be shared and works with no
// script; choosing a pill keeps the search word and searching keeps the chosen category.
describe("ShopSearch", () => {
  it("is a search form to /shop with a round 48 px field, the board's placeholder, and a label for a screen reader only", () => {
    const html = renderToStaticMarkup(<ShopSearch filters={{}} />);

    expect(html).toMatch(/<form[^>]*role="search"/);
    expect(html).toMatch(/<label for="q" class="sr-only">Search the shop<\/label>/);
    expect(html).toContain('placeholder="Serum, soap, sun care"');
    expect(html).toMatch(/name="q"/);
    expect(html).toContain("rounded-pill");
    expect(html).toContain("h-12");
  });

  it("takes the width the board gives it: up to 360 px, at least 240", () => {
    const html = renderToStaticMarkup(<ShopSearch filters={{}} />);

    expect(html).toContain("min-w-60 flex-[0_1_360px]");
  });

  it("shows the word that was searched for, and keeps the chosen category through a new search", () => {
    const html = renderToStaticMarkup(<ShopSearch filters={{ q: "serum", category: 2 }} />);

    expect(html).toContain('value="serum"');
    expect(html).toMatch(/<input type="hidden" name="category" value="2"\/>/);
    expect(renderToStaticMarkup(<ShopSearch filters={{}} />)).not.toContain('name="category"');
  });
});

describe("ShopCount", () => {
  it("says how many the API returned, and the singular for one", () => {
    expect(renderToStaticMarkup(<ShopCount count={16} />)).toContain(">16 products<");
    expect(renderToStaticMarkup(<ShopCount count={1} />)).toContain(">1 product<");
    expect(renderToStaticMarkup(<ShopCount count={16} />)).toContain("text-[15px] text-ink-3");
  });
});

describe("ShopCategories", () => {
  it("is a navigation of pills, All first, each a link that keeps the search word", () => {
    const html = renderToStaticMarkup(<ShopCategories categories={CATEGORIES} filters={{ q: "gel" }} />);

    expect(html).toMatch(/<nav aria-label="Categories"/);
    expect(html).toMatch(/<a [^>]*href="\/shop\?q=gel"[^>]*>All</);
    expect(html).toMatch(/<a [^>]*href="\/shop\?category=1&amp;q=gel"[^>]*>Serums</);
    expect(html).toMatch(/<a [^>]*href="\/shop\?category=2&amp;q=gel"[^>]*>Sun care</);
  });

  it("marks the chosen one in ink and for a screen reader, and All when none is chosen", () => {
    const chosen = renderToStaticMarkup(<ShopCategories categories={CATEGORIES} filters={{ category: 2 }} />);
    const none = renderToStaticMarkup(<ShopCategories categories={CATEGORIES} filters={{}} />);

    expect(chosen).toMatch(/<a [^>]*aria-current="true"[^>]*bg-ink[^>]*>Sun care</);
    expect(chosen.match(/aria-current="true"/g)).toHaveLength(1);
    expect(none).toMatch(/<a [^>]*aria-current="true"[^>]*>All</);
  });

  it("uses the shop's 38 px pill and has only All while the categories load", () => {
    const html = renderToStaticMarkup(<ShopCategories categories={[]} filters={{}} />);

    expect(html).toContain("h-quiet");
    expect(html.match(/<li/g)).toHaveLength(1);
  });
});
