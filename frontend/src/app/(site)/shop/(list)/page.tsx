import type { Metadata } from "next";
import { Suspense } from "react";

import { ProductGrid, ProductGridSkeleton } from "@/components/product-grid";
import { ShopFilterBar } from "@/components/shop-filter-bar";
import { loadCategories } from "@/lib/shop";
import { parseShopFilters, type ShopFilters } from "@/lib/shop-filters";

export const metadata: Metadata = { title: "Shop" };

// The chips need the categories from the API. This fetches them so the page does not have to wait for them.
async function FilterBarWithCategories({ filters }: { filters: ShopFilters }) {
  return <ShopFilterBar categories={await loadCategories()} filters={filters} />;
}

// The heading and the search show at once. The chips and the grid each stream in when their request is done,
// and the grid shows its skeleton meanwhile. The two requests run side by side, so a slow API costs one wait.
// (loading.tsx covers arriving from another page. Changing a filter on this page keeps the old list on screen
// until the API answers, which Next.js does for any navigation within the same page.)
export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const filters = parseShopFilters(await searchParams);

  return (
    <div>
      <h1 className="font-display text-[length:clamp(34px,4.4vw,56px)] font-light">All products</h1>
      <Suspense fallback={<ShopFilterBar categories={[]} filters={filters} />}>
        <FilterBarWithCategories filters={filters} />
      </Suspense>
      <Suspense fallback={<ProductGridSkeleton />}>
        <ProductGrid filters={filters} />
      </Suspense>
    </div>
  );
}
