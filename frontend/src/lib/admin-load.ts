import { unstable_rethrow } from "next/navigation";
import { cache } from "react";

import { ApiError } from "@/lib/api";
import { adminGet } from "@/lib/admin-api";
import {
  ADMIN_APPOINTMENTS_PAGE_SIZE,
  type AdminAppointment,
  type AdminAppointmentRow,
  type AdminResource,
} from "@/lib/admin-appointments";
import { ADMIN_ORDERS_PAGE_SIZE, type AdminOrder, type AdminOrderRow } from "@/lib/admin-orders";
import type { AdminCategory, AdminProduct, AdminService } from "@/lib/admin-types";
import type { CalendarEntry } from "@/lib/calendar";
import { CUSTOMERS_PAGE_SIZE, type Customer, type CustomerRow } from "@/lib/customers";
import { MOVEMENTS_PAGE_SIZE, PURCHASES_PAGE_SIZE, type Purchase, type RawMaterial, type StockMovement, type Supplier } from "@/lib/inventory";
import { INVOICES_PAGE_SIZE, type Invoice, type InvoiceRow, type InvoiceStatus } from "@/lib/invoices";
import type { Summary } from "@/lib/overview";
import type { Activity, Attention, BestSellers, OrderStatusCounts, Sales } from "@/lib/overview-data";
import { liveInvoiceOf, type InvoiceSourceRef } from "@/lib/source-invoice";
import type { PageResponse } from "@/lib/catalogue";
import type { AppointmentStatus, AppointmentType } from "@/lib/booking";
import type { OrderStatus } from "@/lib/orders";
import { monthDates, type PurchaseReport, type YearReport } from "@/lib/report";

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
  load("the products", () => adminGet<PageResponse<AdminProduct>>("/products", { size: 100 }), (page) => ({ products: page.items, totalItems: page.totalItems }));

export const loadAdminProduct = (id: number) =>
  load(`product ${id}`, () => adminGet<AdminProduct>(`/products/${id}`), (product) => ({ product }));

export const loadAdminServices = () =>
  load("the services", () => adminGet<AdminService[]>("/services"), (services) => ({ services }));

export const loadAdminService = (id: number) =>
  load(`service ${id}`, () => adminGet<AdminService>(`/services/${id}`), (service) => ({ service }));

export const loadAdminCategories = () =>
  load("the categories", () => adminGet<AdminCategory[]>("/categories"), (categories) => ({ categories }));

// One page of orders, newest first, optionally of one status and matching a search. The page is counted from 1 here and from 0 by the API.
export const loadAdminOrders = (status: OrderStatus | undefined, q: string | undefined, page: number) =>
  load(
    "the orders",
    () => adminGet<PageResponse<AdminOrderRow>>("/orders", { status, q, page: page - 1, size: ADMIN_ORDERS_PAGE_SIZE }),
    (result) => ({ orders: result.items, totalPages: result.totalPages }),
  );

export const loadAdminOrder = (id: number) =>
  load(`order ${id}`, () => adminGet<AdminOrder>(`/orders/${id}`), (order) => ({ order }));

// One page of appointments, newest first, optionally of one status and one type. The page is counted from 1 here and from 0 by
// the API.
export const loadAdminAppointments = (status: AppointmentStatus | undefined, type: AppointmentType | undefined, page: number) =>
  load(
    "the appointments",
    () =>
      adminGet<PageResponse<AdminAppointmentRow>>("/appointments", {
        status,
        type,
        page: page - 1,
        size: ADMIN_APPOINTMENTS_PAGE_SIZE,
      }),
    (result) => ({ appointments: result.items, totalPages: result.totalPages }),
  );

export const loadAdminAppointment = (id: number) =>
  load(`appointment ${id}`, () => adminGet<AdminAppointment>(`/appointments/${id}`), (appointment) => ({ appointment }));

// The people and rooms an appointment can be confirmed on (one is chosen when it is confirmed).
export const loadAdminResources = () =>
  load("the resources", () => adminGet<AdminResource[]>("/resources"), (resources) => ({ resources }));

// The confirmed appointments that overlap a range (`from` included, `to` not), for the calendar's week, day and month.
export const loadAdminCalendar = (from: string, to: string) =>
  load("the calendar", () => adminGet<CalendarEntry[]>("/calendar", { from, to }), (entries) => ({ entries }));

// The raw materials page. Every material, switched-off ones too (the API sends a `low` flag, so no page holds that rule).
export const loadAdminMaterials = () =>
  load("the raw materials", () => adminGet<RawMaterial[]>("/materials"), (materials) => ({ materials }));

// The active materials at or below their minimum.
export const loadAdminLowStock = () =>
  load("the low stock list", () => adminGet<RawMaterial[]>("/materials/low-stock"), (materials) => ({ materials }));

export const loadAdminSuppliers = () =>
  load("the suppliers", () => adminGet<Supplier[]>("/suppliers"), (suppliers) => ({ suppliers }));

// One page of stock movements, newest first. The page is counted from 1 here and from 0 by the API.
export const loadAdminMovements = (page: number) =>
  load(
    "the stock movements",
    () => adminGet<PageResponse<StockMovement>>("/stock-movements", { page: page - 1, size: MOVEMENTS_PAGE_SIZE }),
    (result) => ({ movements: result.items, totalPages: result.totalPages }),
  );

// One month of the monthly "Raw material purchase expenditure" report, beside the month before. The month is "2026-11"; the page
// has already checked its shape, and the API checks it again.
export const loadAdminReport = (month: string) =>
  load(`the report for ${month}`, () => adminGet<PurchaseReport>("/reports/purchases", { month }), (report) => ({ report }));

// One page of invoices, newest first, optionally of one status and matching a search (the invoice number, the customer, the order
// or booking reference, or part of a phone: the API decides what matches). The page is counted from 1 here and from 0 by the API.
export const loadAdminInvoices = (status: InvoiceStatus | undefined, q: string | undefined, page: number) =>
  load(
    "the invoices",
    () => adminGet<PageResponse<InvoiceRow>>("/invoices", { status, q, page: page - 1, size: INVOICES_PAGE_SIZE }),
    (result) => ({ invoices: result.items, totalPages: result.totalPages }),
  );

export const loadAdminInvoice = (id: number) =>
  load(`invoice ${id}`, () => adminGet<Invoice>(`/invoices/${id}`), (invoice) => ({ invoice }));

// The live invoice an order or an appointment already has, or null. The order and appointment endpoints do not carry an invoice id,
// so this asks the invoice list for the reference (the API searches the order and booking references) and takes the one whose own
// source is this order or appointment. A hundred is the most the API gives at once, and a reference matches only a few.
export const loadLiveInvoice = (source: InvoiceSourceRef & { refNo: string }) =>
  load(
    `the invoice of ${source.refNo}`,
    () => adminGet<PageResponse<InvoiceRow>>("/invoices", { q: source.refNo, page: 0, size: 100 }),
    (result) => ({ invoice: liveInvoiceOf(result.items, source) }),
  );

// One page of customers, by name, optionally matching a search (the name, the email or a phone: the API decides what matches). The
// page is counted from 1 here and from 0 by the API.
export const loadAdminCustomers = (q: string | undefined, page: number) =>
  load(
    "the customers",
    () => adminGet<PageResponse<CustomerRow>>("/customers", { q, page: page - 1, size: CUSTOMERS_PAGE_SIZE }),
    (result) => ({ customers: result.items, totalPages: result.totalPages, totalItems: result.totalItems }),
  );

export const loadAdminCustomer = (id: number) =>
  load(`customer ${id}`, () => adminGet<Customer>(`/customers/${id}`), (customer) => ({ customer }));

// The counts behind the overview's tiles: appointment requests and new orders waiting, low stock, unpaid invoices and what they
// owe, and today's confirmed appointments. Counts only (rule R6); the details come from the lists themselves.
export const loadAdminSummary = () => load("the summary", () => adminGet<Summary>("/summary"), (summary) => ({ summary }));

// One page of purchases, newest first: those of one month ("2026-11") or, with no month, every one. The page is counted from 1 here and from 0 by
// the API.
export const loadAdminPurchases = (month: string | undefined, page: number) =>
  load(
    "the purchases",
    () =>
      adminGet<PageResponse<Purchase>>("/purchases", {
        ...(month ? monthDates(month) : {}),
        page: page - 1,
        size: PURCHASES_PAGE_SIZE,
      }),
    (result) => ({ purchases: result.items, totalPages: result.totalPages }),
  );

// The twelve months of a year ("2026"), each with what was spent on materials: the API's comparison from January to December.
export const loadAdminYear = (year: string) =>
  load(
    `the purchases of ${year}`,
    () => adminGet<YearReport>("/reports/purchases/compare", { from: `${year}-01`, to: `${year}-12` }),
    (report) => ({ report }),
  );

// What the Overview reads beyond the summary (docs/02-api-design.md, section 14b). What needs her now is asked once per request, whichever
// parts of the page want it (the greeting, the cards, the money figures' "still to collect"), so `cache` shares the one answer.
export const loadAdminAttention = cache(() => load("what needs you now", () => adminGet<Attention>("/overview/attention"), (attention) => ({ attention })));

export const loadAdminSales = () => load("the sales", () => adminGet<Sales>("/overview/sales"), (sales) => ({ sales }));

export const loadAdminBestSellers = () => load("the best sellers", () => adminGet<BestSellers>("/overview/best-sellers"), (best) => ({ best }));

export const loadAdminActivity = () => load("how busy you have been", () => adminGet<Activity>("/overview/activity"), (activity) => ({ activity }));

export const loadAdminOrderStatus = () => load("where the orders stand", () => adminGet<OrderStatusCounts>("/overview/order-status"), (counts) => ({ counts }));
