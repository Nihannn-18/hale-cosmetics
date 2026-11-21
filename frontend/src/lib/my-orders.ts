import { unstable_rethrow } from "next/navigation";

import { ApiError } from "@/lib/api";
import { customerGet } from "@/lib/customer-api";
import type { PageResponse } from "@/lib/catalogue";
import {
  isOrderReference,
  looksLikeAnOrder,
  looksLikeAnOrderSummary,
  type OrderResponse,
  type OrderSummary,
} from "@/lib/orders";

// What the account pages need from the customer's own endpoints (docs/02-api-design.md, section 5), with failures turned
// into values so the page can show its own error state (React does not allow JSX inside try/catch, so the catching
// happens here). A lapsed login is not a failure: customerGet redirects, and unstable_rethrow lets that redirect through.
export type MyOrders = { status: "ready"; orders: OrderSummary[]; totalPages: number } | { status: "error" };
export type MyOrderLookup = { status: "ready"; order: OrderResponse } | { status: "missing" } | { status: "error" };

// The history is a page of 20, newest first. The account page counts pages from 1; the API counts from 0.
export const HISTORY_PAGE_SIZE = 20;

function isOrderPage(data: unknown): data is PageResponse<OrderSummary> {
  if (typeof data !== "object" || data === null) return false;
  const page = data as Partial<PageResponse<unknown>>;
  return Array.isArray(page.items) && page.items.every(looksLikeAnOrderSummary) && typeof page.totalPages === "number";
}

export async function loadMyOrders(page: number): Promise<MyOrders> {
  try {
    const data = await customerGet<unknown>("/orders", { page: page - 1, size: HISTORY_PAGE_SIZE });
    if (isOrderPage(data)) return { status: "ready", orders: data.items, totalPages: data.totalPages };
    console.error("The account page got something that is not a page of orders.");
    return { status: "error" };
  } catch (error) {
    unstable_rethrow(error);
    console.error("The account page could not load the orders.", error);
    return { status: "error" };
  }
}

// "missing" is the API's own NOT_FOUND: an order that is not this customer's, or does not exist (the API says the same for
// both). Any other failure is "error", so an outage is never shown as "no such order".
export async function loadMyOrder(orderNo: string): Promise<MyOrderLookup> {
  if (!isOrderReference(orderNo)) return { status: "missing" };
  try {
    const data = await customerGet<unknown>(`/orders/${encodeURIComponent(orderNo)}`);
    if (looksLikeAnOrder(data)) return { status: "ready", order: data };
    console.error(`The account page got something that is not an order for ${orderNo}.`);
    return { status: "error" };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof ApiError && error.status === 404) return { status: "missing" };
    console.error(`The account page could not load order ${orderNo}.`, error);
    return { status: "error" };
  }
}

// The page number in the address (?page=2): a whole number of 1 or more, else 1. It takes the first when the address
// repeats it, and an absurdly large number is treated as the first page.
const MAX_PAGE = 100_000;

export function parsePage(value: string | string[] | undefined): number {
  const first = Array.isArray(value) ? value[0] : value;
  if (first === undefined || !/^[1-9]\d*$/.test(first)) return 1;
  const page = Number(first);
  return page > MAX_PAGE ? 1 : page;
}

// The account page's address for a page (counted from 1). The first page's address has no page in it.
export function accountHref(page: number): string {
  return page === 1 ? "/account" : `/account?page=${page}`;
}

// The links under a list: newer orders and older orders. hrefFor builds the address of a page, so the owner's list can use
// this too with its own addresses.
export function pagerFor(
  page: number,
  totalPages: number,
  hrefFor: (page: number) => string = accountHref,
): { newer: string | null; older: string | null } {
  return {
    newer: page > 1 ? hrefFor(page - 1) : null,
    older: page < totalPages ? hrefFor(page + 1) : null,
  };
}
