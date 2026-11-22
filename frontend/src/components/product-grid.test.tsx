import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { noMatchText, ProductGrid, ProductGridSkeleton } from "@/components/product-grid";
import type { Category, Product } from "@/lib/catalogue";

// "Try again" and the cards use the router. There is no router outside Next.js, so these tests give them a stand-in.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

const serum: Product = {
  id: 1,
  name: "Alpha Arbutin Serum",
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
const soaps: Category = { id: 5, name: "Soaps" };

function apiAnswers(items: Product[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ items, page: 0, size: 100, totalItems: items.length, totalPages: 1 })),
  );
}

async function renderGrid(filters: { category?: number; q?: string } = {}, categories: Category[] = [soaps]) {
  return renderToStaticMarkup(await ProductGrid({ filters, categories }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ProductGrid", () => {
  it("shows a card for each product, in the grid that is four across and narrows with the page", async () => {
    apiAnswers([serum, { ...serum, id: 2, name: "Pimple Care Serum" }]);

    const html = await renderGrid();

    expect(html).toContain("Alpha Arbutin Serum");
    expect(html).toContain("Pimple Care Serum");
    expect(html.match(/<article/g)).toHaveLength(2);
    expect(html).toContain("grid-cols-4 gap-8");
    expect(html).toContain("@max-[1140px]/page:grid-cols-3 @max-[1140px]/page:gap-6");
    expect(html).toContain("@max-[900px]/page:grid-cols-2 @max-[900px]/page:gap-5");
    expect(html).toContain("@max-[560px]/page:grid-cols-1");
  });

  it("shows 'Nothing matches that' with a way back, when a search matches nothing, in the customer's own words", async () => {
    apiAnswers([]);

    const html = await renderGrid({ q: "retinol", category: 5 });

    expect(html).toContain("Nothing matches that");
    expect(html).toContain("No products in Soaps match “retinol”. Try another word, or clear the filter to see the whole shop.");
    expect(html).toMatch(/<a [^>]*href="\/shop"[^>]*>Clear the filter</);
    expect(html).toContain("M15.4 15.4 20 20");
  });

  it("does not offer to clear a filter when there is none, and says the shop is empty instead", async () => {
    apiAnswers([]);

    const html = await renderGrid();

    expect(html).not.toContain("Clear the filter");
    expect(html).not.toContain("Nothing matches that");
    expect(html).toContain("No products yet");
    expect(html).toContain("Please check back soon.");
  });

  it("shows 'We could not load the shop' with Try again, and says the cart is still there, when the API fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));

    const html = await renderGrid();

    expect(html).toContain("We could not load the shop");
    expect(html).toContain("Nothing was lost. Your cart is still here.");
    expect(html).toContain("Try again");
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("<article");
  });

  it("has no first-round tokens in any of its states", async () => {
    apiAnswers([]);
    const empty = await renderGrid({ q: "x" });
    apiAnswers([serum]);
    const full = await renderGrid();

    for (const html of [empty, full]) expect(html).not.toMatch(/espresso|champagne|font-display|uppercase|hairline/);
  });
});

describe("noMatchText", () => {
  it("names the word and the category when it has both", () => {
    expect(noMatchText({ q: "retinol", category: 5 }, [soaps])).toBe("No products in Soaps match “retinol”. Try another word, or clear the filter to see the whole shop.");
  });

  it("names only the word when there is no category, or the category is not known", () => {
    expect(noMatchText({ q: "retinol" }, [soaps])).toBe("No products match “retinol”. Try another word, or clear the filter to see the whole shop.");
    expect(noMatchText({ q: "retinol", category: 99 }, [soaps])).toBe("No products match “retinol”. Try another word, or clear the filter to see the whole shop.");
  });

  it("says a category is empty when only a category was chosen", () => {
    expect(noMatchText({ category: 5 }, [soaps])).toBe("There are no products in Soaps yet. Clear the filter to see the whole shop.");
    expect(noMatchText({ category: 5 }, [])).toBe("There are no products in this category yet. Clear the filter to see the whole shop.");
  });
});

describe("ProductGridSkeleton", () => {
  it("shows eight cards in the grid's shape with a cream shimmer for the picture, and tells a screen reader that products are loading", () => {
    const html = renderToStaticMarkup(<ProductGridSkeleton />);

    expect(html).toContain('aria-label="Loading products"');
    expect(html).toContain('role="status"');
    expect(html.match(/skeleton-cream block aspect-photo/g)).toHaveLength(8);
    expect(html.match(/class="skeleton block/g)).toHaveLength(24);
    expect(html).toContain("grid-cols-4 gap-8");
  });
});
