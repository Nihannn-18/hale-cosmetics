import type { Metadata } from "next";
import { Suspense } from "react";

import { ProductGrid, ProductGridSkeleton } from "@/components/product-grid";
import { ShopCategories, ShopCount, ShopSearch } from "@/components/shop-filter-bar";
import { loadCategories, shopProductsFor } from "@/lib/shop";
import { parseShopFilters, type ShopFilters } from "@/lib/shop-filters";

export const metadata: Metadata = { title: "Shop" };

// The pills and the grid need the categories and the products from the API. Each is fetched inside its own Suspense boundary, so the
// heading and the search show at once and a slow API costs one wait, not two.
async function CategoriesWithData({ filters }: { filters: ShopFilters }) {
  return <ShopCategories categories={await loadCategories()} filters={filters} />;
}

// The count is the number the API returned for this view; it shares the grid's request, and says nothing if the shop could not load.
async function CountWithData({ filters }: { filters: ShopFilters }) {
  const result = await shopProductsFor(filters.category, filters.q);
  return result.status === "ready" ? <ShopCount count={result.products.length} /> : null;
}

async function GridWithData({ filters }: { filters: ShopFilters }) {
  return <ProductGrid filters={filters} categories={await loadCategories()} />;
}

// (loading.tsx covers arriving from another page. Changing a filter on this page keeps the old list on screen until the API answers,
// which Next.js does for any navigation within the same page.)
export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const filters = parseShopFilters(await searchParams);

  return (
    <div className="font-ui">
      <h1 className="t-h1">Shop</h1>
      <p className="mt-3.5 max-w-[520px] text-[17px] font-light leading-[27px] text-ink-2">
        Skincare for everyday use. Delivery or collection, and payment by cash or bank transfer.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <ShopSearch filters={filters} />
        <Suspense fallback={null}>
          <CountWithData filters={filters} />
        </Suspense>
      </div>

      <Suspense fallback={<ShopCategories categories={[]} filters={filters} />}>
        <CategoriesWithData filters={filters} />
      </Suspense>
      <Suspense fallback={<ProductGridSkeleton />}>
        <GridWithData filters={filters} />
      </Suspense>
    </div>
  );
}
