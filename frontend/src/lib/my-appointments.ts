import { unstable_rethrow } from "next/navigation";

import { APPOINTMENT_STATUSES, type AppointmentStatus, type AppointmentType } from "@/lib/booking";
import { formatSlotTime } from "@/lib/booking-time";
import type { PageResponse } from "@/lib/catalogue";
import { customerGet } from "@/lib/customer-api";
import { formatDate } from "@/lib/order-status";

// One row of the account's booking history (GET /me/appointments, docs/02-api-design.md, section 7): enough for the list.
export type AppointmentSummary = {
  refNo: string;
  type: AppointmentType;
  status: AppointmentStatus;
  serviceName?: string;
  requestedStart: string;
  // Present once the owner has confirmed.
  confirmedStart?: string;
  createdAt: string;
};

// The history is a page of 20, newest first, like the orders. The account page counts pages from 1; the API counts from 0.
export const BOOKINGS_PAGE_SIZE = 20;

export type MyAppointments = { status: "ready"; bookings: AppointmentSummary[]; totalPages: number } | { status: "error" };

function isOptionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

export function looksLikeAnAppointmentSummary(data: unknown): data is AppointmentSummary {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return false;
  const row = data as Record<string, unknown>;
  return (
    typeof row.refNo === "string" &&
    (row.type === "CONSULTATION" || row.type === "TREATMENT") &&
    typeof row.status === "string" &&
    (APPOINTMENT_STATUSES as readonly string[]).includes(row.status) &&
    typeof row.requestedStart === "string" &&
    typeof row.createdAt === "string" &&
    isOptionalString(row.serviceName) &&
    isOptionalString(row.confirmedStart)
  );
}

function isAppointmentPage(data: unknown): data is PageResponse<AppointmentSummary> {
  if (typeof data !== "object" || data === null) return false;
  const page = data as Partial<PageResponse<unknown>>;
  return Array.isArray(page.items) && page.items.every(looksLikeAnAppointmentSummary) && typeof page.totalPages === "number";
}

// A lapsed login is not a failure: customerGet redirects, and unstable_rethrow lets that redirect through.
export async function loadMyAppointments(page: number): Promise<MyAppointments> {
  try {
    const data = await customerGet<unknown>("/appointments", { page: page - 1, size: BOOKINGS_PAGE_SIZE });
    if (isAppointmentPage(data)) return { status: "ready", bookings: data.items, totalPages: data.totalPages };
    console.error("The account page got something that is not a page of bookings.");
    return { status: "error" };
  } catch (error) {
    unstable_rethrow(error);
    console.error("The account page could not load the bookings.", error);
    return { status: "error" };
  }
}

// The row's "14 Nov 2026, 11.00": the time the owner confirmed once there is one, otherwise the time that was asked for.
export function bookingWhen(booking: Pick<AppointmentSummary, "requestedStart" | "confirmedStart">): string {
  const instant = booking.confirmedStart ?? booking.requestedStart;
  return `${formatDate(instant)}, ${formatSlotTime(instant)}`;
}

// The account page's two lists, chosen by ?tab= in the address. Anything but "bookings" is the orders list.
export type AccountTab = "orders" | "bookings";

export function parseAccountTab(value: string | string[] | undefined): AccountTab {
  const first = Array.isArray(value) ? value[0] : value;
  return first === "bookings" ? "bookings" : "orders";
}

// The account page's address for a tab and a page (counted from 1). The orders list keeps the address it always had.
export function accountTabHref(tab: AccountTab, page: number): string {
  const query = [tab === "bookings" ? "tab=bookings" : "", page > 1 ? `page=${page}` : ""].filter(Boolean).join("&");
  return query ? `/account?${query}` : "/account";
}
