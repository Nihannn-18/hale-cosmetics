import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ProductGrid, ProductGridSkeleton } from "@/components/product-grid";
import type { Product } from "@/lib/catalogue";

// "Try again" uses the router. There is no router outside Next.js, so these tests give it a stand-in.
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: () => {} }),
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

function apiAnswers(items: Product[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ items, page: 0, size: 100, totalItems: items.length, totalPages: 1 })),
  );
}

async function renderGrid(filters: { category?: number; q?: string } = {}) {
  return renderToStaticMarkup(await ProductGrid({ filters }));
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ProductGrid", () => {
  it("shows a card for each product", async () => {
    apiAnswers([serum, { ...serum, id: 2, name: "Pimple Care Serum" }]);

    const html = await renderGrid();

    expect(html).toContain("Alpha Arbutin Serum");
    expect(html).toContain("Pimple Care Serum");
    expect(html.match(/<li/g)).toHaveLength(2);
  });

  it("shows the designed empty state, with a way back, when a filter matches nothing", async () => {
    apiAnswers([]);

    const html = await renderGrid({ q: "zzz" });

    expect(html).toContain("No products match that");
    expect(html).toContain("Try another word, or clear the category filter.");
    expect(html).toContain('href="/shop"');
    expect(html).toContain("Clear filters");
  });

  it("does not offer to clear filters when there are none to clear", async () => {
    apiAnswers([]);

    const html = await renderGrid();

    expect(html).not.toContain("Clear filters");
    expect(html).not.toContain("No products match that");
  });

  it("shows the designed error state, with Try again, when the API fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));

    const html = await renderGrid();

    expect(html).toContain("We could not load the products.");
    expect(html).toContain("Try again");
    expect(html).toContain('role="alert"');
    expect(html).not.toContain("<li");
  });
});

describe("ProductGridSkeleton", () => {
  it("shows eight placeholders and tells a screen reader that products are loading", () => {
    const html = renderToStaticMarkup(<ProductGridSkeleton />);

    expect(html).toContain('aria-label="Loading products"');
    expect(html.match(/aspect-square/g)).toHaveLength(8);
  });
});
