import { ProductGridSkeleton, ShopGrid } from "@/components/shop-grid";
import { ShopCard } from "@/components/shop-card";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { RetryButton } from "@/components/ui/retry-button";
import { shopProductsFor } from "@/lib/shop";
import { shopHref, type ShopFilters } from "@/lib/shop-filters";
import type { Category } from "@/lib/catalogue";

export { ProductGridSkeleton };

// Says what was searched for, in the customer's own words: "No products in Soaps match “retinol”." The category's name comes from the
// categories the page already has; if they could not be loaded the sentence simply leaves the category out.
export function noMatchText(filters: ShopFilters, categories: Category[]): string {
  const category = categories.find((candidate) => candidate.id === filters.category)?.name;

  if (filters.q && category) return `No products in ${category} match “${filters.q}”. Try another word, or clear the filter to see the whole shop.`;
  if (filters.q) return `No products match “${filters.q}”. Try another word, or clear the filter to see the whole shop.`;
  return `There are no products in ${category ?? "this category"} yet. Clear the filter to see the whole shop.`;
}

// The products for the current filters, or one of the states that replace them: nothing matches the filters, nothing is for sale yet, or
// the shop could not be reached.
export async function ProductGrid({ filters, categories }: { filters: ShopFilters; categories: Category[] }) {
  const result = await shopProductsFor(filters.category, filters.q);

  if (result.status === "error") {
    return (
      <div className="mt-10">
        <ErrorState page title="We could not load the shop" retry={<RetryButton />}>
          Nothing was lost. Your cart is still here.
        </ErrorState>
      </div>
    );
  }

  if (result.products.length === 0) {
    const filtered = filters.category !== undefined || filters.q !== undefined;

    return (
      <div className="mt-10">
        {filtered ? (
          <EmptyState page icon="search" title="Nothing matches that" action={{ href: shopHref({}), label: "Clear the filter", button: true }}>
            {noMatchText(filters, categories)}
          </EmptyState>
        ) : (
          <EmptyState page title="No products yet">
            Please check back soon.
          </EmptyState>
        )}
      </div>
    );
  }

  return (
    <ShopGrid>
      {result.products.map((product) => (
        <ShopCard key={product.id} product={product} />
      ))}
    </ShopGrid>
  );
}
