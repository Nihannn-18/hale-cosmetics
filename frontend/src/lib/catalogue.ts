import { ApiError, apiGet } from "@/lib/api";

// Shapes of the public catalogue API (docs/02-api-design.md, section 3). Money is a string such as "2000.00".
export type PackagingType = "DROPPER" | "JAR" | "TUBE" | "SOAP" | "OIL_BOTTLE";
export type ServiceKind = "TREATMENT" | "CONSULTATION";

export type Category = { id: number; name: string };

export type Product = {
  id: number;
  name: string;
  description: string | null;
  howToUse: string | null;
  sizeLabel: string | null;
  price: string;
  categoryId: number;
  categoryName: string;
  packagingType: PackagingType;
  imageUrl: string | null;
  imageAlt: string | null;
  inStock: boolean;
};

export type Service = {
  id: number;
  name: string;
  description: string | null;
  price: string;
  durationMinutes: number;
  kind: ServiceKind;
};

export type PageResponse<T> = { items: T[]; page: number; size: number; totalItems: number; totalPages: number };

// The API allows at most 100 per page. The catalogue is far smaller, so the shop asks for one big
// page and has no pager. Add one when the owner's catalogue gets close to 100 products.
const SHOP_PAGE_SIZE = 100;

export function getProducts(filters: { category?: number; q?: string }): Promise<PageResponse<Product>> {
  return apiGet<PageResponse<Product>>("/products", {
    category: filters.category,
    q: filters.q,
    size: SHOP_PAGE_SIZE,
  });
}

// null means the API said NOT_FOUND (unknown or inactive product). Any other failure is thrown, so an
// API outage is never shown to the customer as "this page is not here".
export async function getProduct(id: number): Promise<Product | null> {
  try {
    return await apiGet<Product>(`/products/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

// null means the API said NOT_FOUND (unknown or inactive service). Any other failure is thrown, as for a product.
export async function getService(id: number): Promise<Service | null> {
  try {
    return await apiGet<Service>(`/services/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function getCategories(): Promise<Category[]> {
  return apiGet<Category[]>("/categories");
}

// Every active service, the consultation included.
export function getServices(): Promise<Service[]> {
  return apiGet<Service[]>("/services");
}

// A product id from the address: digits only, no sign, no leading zero, small enough to be exact.
// Anything else cannot be a product, so the page can answer 404 without bothering the API.
export function parseProductId(text: string): number | null {
  return /^[1-9]\d{0,14}$/.test(text) ? Number(text) : null;
}

// A service id from the address has the same shape as a product id.
export function parseServiceId(text: string): number | null {
  return parseProductId(text);
}
