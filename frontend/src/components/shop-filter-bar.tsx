import Form from "next/form";
import Link from "next/link";

import type { Category } from "@/lib/catalogue";
import { shopHref, type ShopFilters } from "@/lib/shop-filters";

function Chip({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={`inline-flex min-h-9 items-center pointer-coarse:min-h-11 rounded-sm border px-[14px] text-[12px] tracking-[0.08em] transition-colors duration-(--motion-micro) ease-hale ${
        active
          ? "border-espresso-900 bg-espresso-900 text-ivory"
          : "border-espresso-900/20 hover:border-espresso-900/50"
      }`}
    >
      {children}
    </Link>
  );
}

// Category chips and the name search. Both live in the address (/shop?category=3&q=serum), so a filtered
// view can be shared and works without JavaScript. Choosing a chip keeps the search word, and searching
// keeps the chosen category. The search runs when the customer presses Enter.
export function ShopFilterBar({ categories, filters }: { categories: Category[]; filters: ShopFilters }) {
  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-5 border-b border-hairline pb-[18px]">
      <nav aria-label="Categories">
        <ul className="flex flex-wrap gap-2">
          <li>
            <Chip href={shopHref({ q: filters.q })} active={filters.category === undefined}>
              All
            </Chip>
          </li>
          {categories.map((category) => (
            <li key={category.id}>
              <Chip href={shopHref({ category: category.id, q: filters.q })} active={filters.category === category.id}>
                {category.name}
              </Chip>
            </li>
          ))}
        </ul>
      </nav>

      <Form action="/shop" role="search">
        {filters.category === undefined ? null : <input type="hidden" name="category" value={filters.category} />}
        <label className="flex min-w-[200px] items-center gap-[10px] pointer-coarse:min-h-11 border-b border-espresso-900/25 pb-[6px] focus-within:border-espresso-900">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" className="text-espresso-900/68" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4.5 4.5" />
          </svg>
          <span className="sr-only">Search products</span>
          <input
            type="search"
            name="q"
            defaultValue={filters.q}
            placeholder="Search products"
            enterKeyHint="search"
            autoComplete="off"
            className="min-h-8 pointer-coarse:min-h-11 min-w-0 flex-1 bg-transparent text-[14px] placeholder:text-espresso-900/68"
          />
        </label>
      </Form>
    </div>
  );
}
