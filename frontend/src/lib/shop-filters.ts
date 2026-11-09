export type ShopFilters = { category?: number; q?: string };

type SearchParams = Record<string, string | string[] | undefined>;

const MAX_SEARCH_LENGTH = 100;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

// The filters come from the address, which anyone can edit, so every value is checked here.
export function parseShopFilters(params: SearchParams): ShopFilters {
  const filters: ShopFilters = {};

  const category = first(params.category);
  if (category !== undefined && /^[1-9]\d{0,14}$/.test(category)) {
    filters.category = Number(category);
  }

  const q = first(params.q)?.trim().slice(0, MAX_SEARCH_LENGTH).trim();
  if (q) {
    filters.q = q;
  }

  return filters;
}

// The address for a filtered shop view, e.g. /shop?category=3&q=serum.
export function shopHref(filters: ShopFilters): string {
  const search = new URLSearchParams();
  if (filters.category !== undefined) search.set("category", String(filters.category));
  if (filters.q) search.set("q", filters.q);
  const query = search.toString();
  return query ? `/shop?${query}` : "/shop";
}
