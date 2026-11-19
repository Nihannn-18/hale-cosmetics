import Link from "next/link";

import { outlineButton } from "@/components/button-styles";
import { LoadError } from "@/components/load-error";
import { ProductCard } from "@/components/product-card";
import { loadShopProducts } from "@/lib/shop";
import type { ShopFilters } from "@/lib/shop-filters";

const GRID =
  "mt-9 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-[clamp(18px,2.2vw,32px)]";

// The loading state: eight grey squares with a sweeping highlight, in the grid's own shape.
export function ProductGridSkeleton() {
  return (
    <div className={GRID} role="status" aria-label="Loading products">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} aria-hidden="true">
          <div className="shimmer aspect-square rounded-sm" />
          <div className="shimmer mt-4 h-[13px] w-[70%] rounded-[2px]" />
          <div className="shimmer mt-[9px] h-[11px] w-[40%] rounded-[2px]" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ filtered }: { filtered: boolean }) {
  return (
    <div className="mt-10 rounded-md border border-hairline px-7 py-18 text-center">
      <div aria-hidden="true" className="mx-auto mb-[18px] size-[30px] rounded-full border border-espresso-900/25" />
      {filtered ? (
        <>
          <p className="font-display text-[26px]">No products match that</p>
          <p className="mt-2 text-[14px] text-espresso-900/68">Try another word, or clear the category filter.</p>
          <Link href="/shop" className={`${outlineButton} mt-5`}>
            Clear filters
          </Link>
        </>
      ) : (
        <>
          <p className="font-display text-[26px]">No products yet</p>
          <p className="mt-2 text-[14px] text-espresso-900/68">Please check back soon.</p>
        </>
      )}
    </div>
  );
}

// The products for the current filters, or one of the two states that replace them.
export async function ProductGrid({ filters }: { filters: ShopFilters }) {
  const result = await loadShopProducts(filters);

  if (result.status === "error") {
    return (
      <LoadError title="We could not load the products.">
        Check your connection and try again.
      </LoadError>
    );
  }

  if (result.products.length === 0) {
    return <EmptyState filtered={filters.category !== undefined || filters.q !== undefined} />;
  }

  return (
    <ul className={GRID}>
      {result.products.map((product) => (
        <li key={product.id} className="min-w-0">
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
