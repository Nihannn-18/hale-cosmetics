import Form from "next/form";

import { SearchField } from "@/components/ui/fields";
import { FilterPill } from "@/components/ui/filter-pill";
import type { Category } from "@/lib/catalogue";
import { shopHref, type ShopFilters } from "@/lib/shop-filters";

// The shop's search and category pills (Public-v2-Shopping, "Shop"). Both live in the address (/shop?category=3&q=serum), so a filtered view
// can be shared and works without JavaScript. Choosing a pill keeps the search word, and searching keeps the chosen category. The search
// runs when the customer presses Enter. The page's own words say what the field is, so its label is for a screen reader only.
export function ShopSearch({ filters }: { filters: ShopFilters }) {
  return (
    <Form action="/shop" role="search" className="min-w-60 flex-[0_1_360px]">
      {filters.category === undefined ? null : <input type="hidden" name="category" value={filters.category} />}
      <SearchField
        label="Search the shop"
        name="q"
        hideLabel
        defaultValue={filters.q}
        placeholder="Serum, soap, sun care"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={100}
      />
    </Form>
  );
}

// "16 products", or "1 product": the number the API returned for this view, so it is never a figure the page made up.
export function ShopCount({ count }: { count: number }) {
  return <div className="text-[15px] text-ink-3">{`${count} ${count === 1 ? "product" : "products"}`}</div>;
}

export function ShopCategories({ categories, filters }: { categories: Category[]; filters: ShopFilters }) {
  return (
    <nav aria-label="Categories" className="mt-5">
      <ul className="flex flex-wrap gap-2.5">
        <li>
          <FilterPill size="category" selected={filters.category === undefined} href={shopHref({ q: filters.q })}>
            All
          </FilterPill>
        </li>
        {categories.map((category) => (
          <li key={category.id}>
            <FilterPill size="category" selected={filters.category === category.id} href={shopHref({ category: category.id, q: filters.q })}>
              {category.name}
            </FilterPill>
          </li>
        ))}
      </ul>
    </nav>
  );
}
