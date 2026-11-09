import { unstable_rethrow } from "next/navigation";

import { ApiError } from "@/lib/api";
import { adminGet } from "@/lib/admin-api";
import type { AdminCategory, AdminProduct, AdminService } from "@/lib/admin-types";
import type { PageResponse } from "@/lib/catalogue";

// What a dashboard page needs from the owner's endpoints, with failures turned into values so the page can show
// its own error state (React does not allow JSX inside try/catch, so the catching happens here). A lapsed login is
// not a failure: adminGet redirects to sign in, and unstable_rethrow lets that redirect through.
export type Loaded<T> = ({ status: "ready" } & T) | { status: "missing" } | { status: "error" };

async function load<T, R>(what: string, read: () => Promise<R>, ready: (value: R) => T): Promise<Loaded<T>> {
  try {
    return { status: "ready", ...ready(await read()) };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ApiError && error.status === 404) return { status: "missing" };
    console.error(`The dashboard could not load ${what}.`, error);
    return { status: "error" };
  }
}

// The catalogue is small, so one page of up to 100 (the API maximum) holds all of it.
export const loadAdminProducts = () =>
  load("the products", () => adminGet<PageResponse<AdminProduct>>("/products", { size: 100 }), (page) => ({ products: page.items }));

export const loadAdminProduct = (id: number) =>
  load(`product ${id}`, () => adminGet<AdminProduct>(`/products/${id}`), (product) => ({ product }));

export const loadAdminServices = () =>
  load("the services", () => adminGet<AdminService[]>("/services"), (services) => ({ services }));

export const loadAdminService = (id: number) =>
  load(`service ${id}`, () => adminGet<AdminService>(`/services/${id}`), (service) => ({ service }));

export const loadAdminCategories = () =>
  load("the categories", () => adminGet<AdminCategory[]>("/categories"), (categories) => ({ categories }));
