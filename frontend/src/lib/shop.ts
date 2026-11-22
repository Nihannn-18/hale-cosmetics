import { unstable_rethrow } from "next/navigation";
import { cache } from "react";

import {
  getCategories,
  getProduct,
  getProducts,
  getService,
  getServices,
  type Category,
  type Product,
  type Service,
} from "@/lib/catalogue";
import type { ShopFilters } from "@/lib/shop-filters";

export type ShopProducts = { status: "ready"; products: Product[] } | { status: "error" };
export type ProductLookup = { status: "ready"; product: Product } | { status: "missing" } | { status: "error" };
export type TreatmentList = { status: "ready"; services: Service[] } | { status: "error" };
export type ServiceLookup = { status: "ready"; service: Service } | { status: "missing" } | { status: "error" };

// Asks the API for the shop's products. A failure becomes a value so the page can show its designed error
// state in place of the grid. (React's rules for Server Components do not allow JSX inside try/catch,
// so the catching happens here, away from the page.)
export async function loadShopProducts(filters: ShopFilters): Promise<ShopProducts> {
  try {
    const page = await getProducts(filters);
    return { status: "ready", products: page.items };
  } catch (error) {
    unstable_rethrow(error);
    console.error("The shop could not load its products.", error);
    return { status: "error" };
  }
}

// The shop page asks for its products twice, once for the count beside the search and once for the grid. cache() makes them share one
// request while the page is drawn; its arguments are plain values because cache() tells calls apart by what they are given.
export const shopProductsFor = cache((category: number | undefined, q: string | undefined) => loadShopProducts({ category, q }));

// The category chips and the footer links need the categories, but the shop still works without them.
export async function loadCategories(): Promise<Category[]> {
  try {
    return await getCategories();
  } catch (error) {
    unstable_rethrow(error);
    console.error("The shop could not load its categories.", error);
    return [];
  }
}

// "missing" is the API's own NOT_FOUND (an unknown or retired product). Any other failure is "error", so an
// outage is never shown to the customer as "this page is not here".
export async function loadProduct(id: number): Promise<ProductLookup> {
  try {
    const product = await getProduct(id);
    return product ? { status: "ready", product } : { status: "missing" };
  } catch (error) {
    unstable_rethrow(error);
    console.error(`The shop could not load product ${id}.`, error);
    return { status: "error" };
  }
}

export async function loadServices(): Promise<TreatmentList> {
  try {
    return { status: "ready", services: await getServices() };
  } catch (error) {
    unstable_rethrow(error);
    console.error("The shop could not load the services.", error);
    return { status: "error" };
  }
}

// "missing" is the API's own NOT_FOUND (an unknown or switched-off service). Any other failure is "error", so an outage is
// never shown to the customer as "this page is not here".
export async function loadService(id: number): Promise<ServiceLookup> {
  try {
    const service = await getService(id);
    return service ? { status: "ready", service } : { status: "missing" };
  } catch (error) {
    unstable_rethrow(error);
    console.error(`The treatments page could not load service ${id}.`, error);
    return { status: "error" };
  }
}
