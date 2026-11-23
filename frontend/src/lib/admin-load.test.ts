import { afterEach, describe, expect, it, vi } from "vitest";

import { anAdminAppointment, anAdminAppointmentRow } from "@/lib/admin-appointment-fixtures";
import { aCustomer, aCustomerRow } from "@/lib/customer-fixtures";
import { aSummary } from "@/lib/overview-fixtures";
import { aYearOfSales, eightWeeks, nothingWaiting, someBestSellers, someOrders } from "@/lib/overview-data-fixtures";
import { anInvoice, anInvoiceRow } from "@/lib/invoice-fixtures";
import {
  loadAdminActivity,
  loadAdminAppointment,
  loadAdminAppointments,
  loadAdminAttention,
  loadAdminBestSellers,
  loadAdminCalendar,
  loadAdminCategories,
  loadAdminCustomer,
  loadAdminCustomers,
  loadAdminInvoice,
  loadAdminInvoices,
  loadAdminLowStock,
  loadLiveInvoice,
  loadAdminMaterials,
  loadAdminMovements,
  loadAdminOrder,
  loadAdminOrderStatus,
  loadAdminOrders,
  loadAdminProduct,
  loadAdminProducts,
  loadAdminPurchases,
  loadAdminReport,
  loadAdminSales,
  loadAdminResources,
  loadAdminService,
  loadAdminServices,
  loadAdminSuppliers,
  loadAdminSummary,
  loadAdminYear,
} from "@/lib/admin-load";

// Pages run on the server, so the cookie comes from next/headers and a lapsed login becomes a redirect.
const redirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT ${path}`);
});

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "the-token" }) }) }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: (path: string) => redirect(path),
  // Like the real one: Next.js's own errors (a redirect here) go through, anything else is left for the caller.
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT")) throw error;
  },
}));

type FetchImpl = (input: string, init?: RequestInit) => Promise<Response>;

function mockFetch(impl: FetchImpl) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  redirect.mockClear();
});

const product = { id: 4, name: "Alpha", active: false };

describe("the dashboard's loaders", () => {
  it("ask the owner's endpoint and pass the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [product], page: 0, size: 100, totalItems: 1, totalPages: 1 }));

    const result = await loadAdminProducts();

    expect(result).toEqual({ status: "ready", products: [product], totalItems: 1 });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/products?size=100");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
  });

  it("send the owner to sign in again when the login has lapsed", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));

    await expect(loadAdminProducts()).rejects.toThrow("NEXT_REDIRECT /admin/login");
    expect(redirect).toHaveBeenCalledWith("/admin/login");
  });

  it("send a customer's login away too (403)", async () => {
    mockFetch(async () => Response.json({ code: "FORBIDDEN", message: "x", fieldErrors: [] }, { status: 403 }));

    await expect(loadAdminServices()).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });

  it("report a missing product or service as missing, so the page can say so", async () => {
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));

    expect(await loadAdminProduct(99)).toEqual({ status: "missing" });
    expect(await loadAdminService(99)).toEqual({ status: "missing" });
  });

  it("report an outage as an error, never as missing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));

    expect(await loadAdminProducts()).toEqual({ status: "error" });
    expect(await loadAdminProduct(4)).toEqual({ status: "error" });
    expect(await loadAdminServices()).toEqual({ status: "error" });
    expect(await loadAdminCategories()).toEqual({ status: "error" });
  });

  it("load categories and a single product", async () => {
    mockFetch(async (url) => Response.json(url.includes("/categories") ? [{ id: 1, name: "Serums", sortOrder: 1 }] : product));

    expect(await loadAdminCategories()).toEqual({ status: "ready", categories: [{ id: 1, name: "Serums", sortOrder: 1 }] });
    expect(await loadAdminProduct(4)).toEqual({ status: "ready", product });
  });
});

const orderRow = {
  id: 7,
  orderNo: "ORD-000007",
  status: "PLACED",
  fulfilmentType: "DELIVERY",
  paymentPreference: "CASH",
  customerName: "Nimali Perera",
  customerPhone: "94771234567",
  total: "4450.00",
  createdAt: "2026-11-08T04:00:00Z",
};

describe("the dashboard's order loaders", () => {
  it("ask for a page of orders, counted from 0 for the API, with the status filter, and pass the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [orderRow], page: 1, size: 20, totalItems: 25, totalPages: 2 }));

    const result = await loadAdminOrders("PLACED", undefined, 2);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/orders?status=PLACED&page=1&size=20");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", orders: [orderRow], totalPages: 2 });
  });

  it("leave the status out of the request when there is no filter", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }));

    await loadAdminOrders(undefined, undefined, 1);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/orders?page=0&size=20");
  });

  it("pass a search on to the API, with the status, so it matches the number, the name or the phone", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }));

    await loadAdminOrders("READY", "Nethmi", 3);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/orders?status=READY&q=Nethmi&page=2&size=20");
  });

  it("ask for one order by its id", async () => {
    const order = { ...orderRow, customer: { id: 3, fullName: "Nimali Perera", phone: "94771234567", email: "n@example.lk" } };
    const fetchMock = mockFetch(async () => Response.json(order));

    expect(await loadAdminOrder(7)).toEqual({ status: "ready", order });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/orders/7");
  });

  it("report an order that does not exist as missing, and an outage as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));
    expect(await loadAdminOrder(99)).toEqual({ status: "missing" });

    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadAdminOrder(7)).toEqual({ status: "error" });
    expect(await loadAdminOrders(undefined, undefined, 1)).toEqual({ status: "error" });
  });

  it("send a lapsed login to sign in again", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));

    await expect(loadAdminOrders(undefined, undefined, 1)).rejects.toThrow("NEXT_REDIRECT /admin/login");
    await expect(loadAdminOrder(7)).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });
});

describe("the dashboard's appointment loaders", () => {
  it("ask for a page of appointments, counted from 0 for the API, with both filters, and pass the login cookie on", async () => {
    const row = anAdminAppointmentRow();
    const fetchMock = mockFetch(async () => Response.json({ items: [row], page: 1, size: 20, totalItems: 25, totalPages: 2 }));

    const result = await loadAdminAppointments("REQUESTED", "TREATMENT", 2);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/appointments?status=REQUESTED&type=TREATMENT&page=1&size=20");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", appointments: [row], totalPages: 2 });
  });

  it("leave a filter out of the request when there is none", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }));

    await loadAdminAppointments(undefined, undefined, 1);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/appointments?page=0&size=20");
  });

  it("ask for one appointment by its id", async () => {
    const appointment = anAdminAppointment();
    const fetchMock = mockFetch(async () => Response.json(appointment));

    expect(await loadAdminAppointment(17)).toEqual({ status: "ready", appointment });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/appointments/17");
  });

  it("ask for the people and rooms an appointment can be confirmed on", async () => {
    const resources = [{ id: 1, name: "Owner / therapist", type: "STAFF" }, { id: 2, name: "Treatment room", type: "ROOM" }];
    const fetchMock = mockFetch(async () => Response.json(resources));

    expect(await loadAdminResources()).toEqual({ status: "ready", resources });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/resources");
  });

  it("report an appointment that does not exist as missing, and an outage as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));
    expect(await loadAdminAppointment(99)).toEqual({ status: "missing" });

    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadAdminAppointment(17)).toEqual({ status: "error" });
    expect(await loadAdminAppointments(undefined, undefined, 1)).toEqual({ status: "error" });
    expect(await loadAdminResources()).toEqual({ status: "error" });
  });

  it("send a lapsed login to sign in again", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));

    await expect(loadAdminAppointments(undefined, undefined, 1)).rejects.toThrow("NEXT_REDIRECT /admin/login");
    await expect(loadAdminAppointment(17)).rejects.toThrow("NEXT_REDIRECT /admin/login");
    await expect(loadAdminResources()).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });
});

describe("the dashboard's calendar loader", () => {
  const entry = { id: 17, refNo: "BKG-000045", type: "TREATMENT", title: "Hydra Facial · Nethmi Perera", start: "2026-11-20T05:30:00Z", end: "2026-11-20T06:30:00Z", resourceId: 1, status: "CONFIRMED" };

  it("asks for the confirmed appointments in the range, with the instants as they are, and passes the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json([entry]));

    const result = await loadAdminCalendar("2026-11-15T18:30:00.000Z", "2026-11-22T18:30:00.000Z");

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/calendar?from=2026-11-15T18%3A30%3A00.000Z&to=2026-11-22T18%3A30%3A00.000Z");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", entries: [entry] });
  });

  it("reports an outage as an error, and sends a lapsed login to sign in again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadAdminCalendar("a", "b")).toEqual({ status: "error" });

    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));
    await expect(loadAdminCalendar("a", "b")).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });
});

describe("the raw materials loaders", () => {
  const material = { id: 3, name: "Alpha arbutin powder", unit: "g", lowStockThreshold: "250.000", currentStock: "120.000", active: true, low: true };

  it("ask for every material and pass the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json([material]));

    expect(await loadAdminMaterials()).toEqual({ status: "ready", materials: [material] });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/materials");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
  });

  it("ask for the materials at or below their minimum", async () => {
    const fetchMock = mockFetch(async () => Response.json([material]));

    expect(await loadAdminLowStock()).toEqual({ status: "ready", materials: [material] });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/materials/low-stock");
  });

  it("ask for the suppliers", async () => {
    const supplier = { id: 4, name: "Colombo Botanicals", phone: "0112345678" };
    const fetchMock = mockFetch(async () => Response.json([supplier]));

    expect(await loadAdminSuppliers()).toEqual({ status: "ready", suppliers: [supplier] });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/suppliers");
  });

  it("ask for one page of movements, counted from 1 here and from 0 by the API", async () => {
    const movement = { id: 9, materialId: 3, material: "Alpha arbutin powder", unit: "g", type: "ADJUSTMENT", quantityChange: "-50.000", reason: "Spillage", createdAt: "2026-11-04T05:00:00Z" };
    const fetchMock = mockFetch(async () => Response.json({ items: [movement], page: 2, size: 20, totalItems: 45, totalPages: 3 }));

    const result = await loadAdminMovements(3);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/stock-movements?page=2&size=20");
    expect(result).toEqual({ status: "ready", movements: [movement], totalPages: 3 });
  });

  it("ask for one page of the purchases of a month, from its first day to its last, counted from 1 here and from 0 by the API", async () => {
    const purchase = { id: 21, materialId: 3, material: "Alpha arbutin powder", unit: "g", purchaseDate: "2026-11-05", quantity: "500.000", unitCost: "42.0000", totalCost: "21000.00", createdAt: "2026-11-05T05:00:00Z" };
    const fetchMock = mockFetch(async () => Response.json({ items: [purchase], page: 1, size: 20, totalItems: 25, totalPages: 2 }));

    const result = await loadAdminPurchases("2026-11", 2);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/purchases?from=2026-11-01&to=2026-11-30&page=1&size=20");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", purchases: [purchase], totalPages: 2 });
  });

  it("ask for every purchase, with no dates, when no month is given", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }));

    await loadAdminPurchases(undefined, 1);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/purchases?page=0&size=20");
  });

  it("ask for the twelve months of a year, January to December", async () => {
    const report = { title: "Raw material purchase expenditure", months: [{ month: "2026-01", total: "74200.00", changeFromPrevious: "1.00" }] };
    const fetchMock = mockFetch(async () => Response.json(report));

    expect(await loadAdminYear("2026")).toEqual({ status: "ready", report });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/reports/purchases/compare?from=2026-01&to=2026-12");
  });

  it("ask for the report of one month", async () => {
    const report = { title: "Raw material purchase expenditure", month: "2026-10", previousMonth: "2026-09", lines: [], total: "0.00", previousTotal: "0.00", change: "0.00" };
    const fetchMock = mockFetch(async () => Response.json(report));

    expect(await loadAdminReport("2026-10")).toEqual({ status: "ready", report });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/reports/purchases?month=2026-10");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
  });

  it("report an outage as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));

    expect(await loadAdminReport("2026-10")).toEqual({ status: "error" });
    expect(await loadAdminMaterials()).toEqual({ status: "error" });
    expect(await loadAdminLowStock()).toEqual({ status: "error" });
    expect(await loadAdminSuppliers()).toEqual({ status: "error" });
    expect(await loadAdminMovements(1)).toEqual({ status: "error" });
    expect(await loadAdminPurchases("2026-11", 1)).toEqual({ status: "error" });
    expect(await loadAdminYear("2026")).toEqual({ status: "error" });
  });

  it("send the owner to sign in again when the login has lapsed", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));

    await expect(loadAdminMaterials()).rejects.toThrow("NEXT_REDIRECT /admin/login");
    await expect(loadAdminMovements(1)).rejects.toThrow("NEXT_REDIRECT /admin/login");
    await expect(loadAdminReport("2026-10")).rejects.toThrow("NEXT_REDIRECT /admin/login");
    await expect(loadAdminPurchases("2026-11", 1)).rejects.toThrow("NEXT_REDIRECT /admin/login");
    await expect(loadAdminYear("2026")).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });
});

describe("the dashboard's invoice loaders", () => {
  it("ask for a page of invoices, counted from 0 for the API, with the status and the search, and pass the login cookie on", async () => {
    const row = anInvoiceRow();
    const fetchMock = mockFetch(async () => Response.json({ items: [row], page: 1, size: 20, totalItems: 25, totalPages: 2 }));

    const result = await loadAdminInvoices("UNPAID", "Nethmi Perera", 2);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/invoices?status=UNPAID&q=Nethmi+Perera&page=1&size=20");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", invoices: [row], totalPages: 2 });
  });

  it("leave the status and the search out of the request when there are none", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }));

    await loadAdminInvoices(undefined, undefined, 1);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/invoices?page=0&size=20");
  });

  it("ask for one invoice by its id", async () => {
    const invoice = anInvoice();
    const fetchMock = mockFetch(async () => Response.json(invoice));

    expect(await loadAdminInvoice(8)).toEqual({ status: "ready", invoice });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/invoices/8");
  });

  it("report an invoice that does not exist as missing, and an outage as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));
    expect(await loadAdminInvoice(99)).toEqual({ status: "missing" });

    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadAdminInvoice(8)).toEqual({ status: "error" });
    expect(await loadAdminInvoices(undefined, undefined, 1)).toEqual({ status: "error" });
  });

  it("send a lapsed login to sign in again", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));

    await expect(loadAdminInvoices(undefined, undefined, 1)).rejects.toThrow("NEXT_REDIRECT /admin/login");
    await expect(loadAdminInvoice(8)).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });
});

// The order and appointment pages do not carry an invoice id, so the page asks the invoice list for the reference and takes the
// live invoice made from exactly that order or appointment.
describe("the loader of the invoice an order or an appointment has", () => {
  const page = (items: unknown[]) => Response.json({ items, page: 0, size: 100, totalItems: items.length, totalPages: 1 });

  it("searches the invoices for the reference and finds the one made from this order", async () => {
    const mine = anInvoiceRow({ id: 2, source: { type: "ORDER", id: 55, refNo: "ORD-000055" } });
    const other = anInvoiceRow({ id: 3, source: { type: "ORDER", id: 551, refNo: "ORD-0000551" } });
    const fetchMock = mockFetch(async () => page([other, mine]));

    const result = await loadLiveInvoice({ type: "ORDER", id: 55, refNo: "ORD-000055" });

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/invoices?q=ORD-000055&page=0&size=100");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", invoice: mine });
  });

  it("finds nothing when no invoice was made from it, or only a void one", async () => {
    mockFetch(async () => page([]));
    expect(await loadLiveInvoice({ type: "ORDER", id: 55, refNo: "ORD-000055" })).toEqual({ status: "ready", invoice: null });

    mockFetch(async () => page([anInvoiceRow({ status: "VOID" })]));
    expect(await loadLiveInvoice({ type: "ORDER", id: 55, refNo: "ORD-000055" })).toEqual({ status: "ready", invoice: null });
  });

  it("reports an outage as an error, and sends a lapsed login to sign in again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadLiveInvoice({ type: "ORDER", id: 55, refNo: "ORD-000055" })).toEqual({ status: "error" });

    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));
    await expect(loadLiveInvoice({ type: "ORDER", id: 55, refNo: "ORD-000055" })).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });
});

describe("the dashboard's customer loaders", () => {
  it("ask for a page of customers, counted from 0 for the API, with the search, and pass the login cookie on", async () => {
    const row = aCustomerRow();
    const fetchMock = mockFetch(async () => Response.json({ items: [row], page: 1, size: 20, totalItems: 25, totalPages: 2 }));

    const result = await loadAdminCustomers("Nethmi Perera", 2);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/customers?q=Nethmi+Perera&page=1&size=20");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", customers: [row], totalPages: 2, totalItems: 25 });
  });

  it("leave the search out of the request when there is none", async () => {
    const fetchMock = mockFetch(async () => Response.json({ items: [], page: 0, size: 20, totalItems: 0, totalPages: 0 }));

    await loadAdminCustomers(undefined, 1);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/customers?page=0&size=20");
  });

  it("ask for one customer by their id", async () => {
    const customer = aCustomer();
    const fetchMock = mockFetch(async () => Response.json(customer));

    expect(await loadAdminCustomer(31)).toEqual({ status: "ready", customer });
    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/customers/31");
  });

  it("report a customer that does not exist as missing, and an outage as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => Response.json({ code: "NOT_FOUND", message: "x", fieldErrors: [] }, { status: 404 }));
    expect(await loadAdminCustomer(99)).toEqual({ status: "missing" });

    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadAdminCustomer(31)).toEqual({ status: "error" });
    expect(await loadAdminCustomers(undefined, 1)).toEqual({ status: "error" });
  });

  it("send a lapsed login to sign in again", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));

    await expect(loadAdminCustomers(undefined, 1)).rejects.toThrow("NEXT_REDIRECT /admin/login");
    await expect(loadAdminCustomer(31)).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });
});

describe("the dashboard's summary loader", () => {
  it("asks for the summary and passes the login cookie on", async () => {
    const summary = aSummary();
    const fetchMock = mockFetch(async () => Response.json(summary));

    const result = await loadAdminSummary();

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/admin/summary");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", summary });
  });

  it("reports an outage as an error, and sends a lapsed login to sign in again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadAdminSummary()).toEqual({ status: "error" });

    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));
    await expect(loadAdminSummary()).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });
});

// What the Overview reads beyond the summary (docs/02-api-design.md, section 14b): five owner-only endpoints, each read on its own.
describe("the overview's loaders", () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    ["what needs you now", "/overview/attention", () => nothingWaiting(), () => loadAdminAttention(), "attention"],
    ["the sales", "/overview/sales", () => aYearOfSales(), () => loadAdminSales(), "sales"],
    ["the best sellers", "/overview/best-sellers", () => someBestSellers(), () => loadAdminBestSellers(), "best"],
    ["how busy you have been", "/overview/activity", () => eightWeeks(), () => loadAdminActivity(), "activity"],
    ["where the orders stand", "/overview/order-status", () => someOrders(), () => loadAdminOrderStatus(), "counts"],
  ])("reads %s from the owner's endpoint with the login cookie", async (_what, path, make, load, key) => {
    const body = make();
    const fetchMock = mockFetch(async () => Response.json(body));

    const result = await load();

    expect(fetchMock.mock.calls[0][0]).toBe(`http://localhost:8080/api/v1/admin${path}`);
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
    expect(result).toEqual({ status: "ready", [key]: body });
  });

  it.each([
    ["attention", () => loadAdminAttention()],
    ["sales", () => loadAdminSales()],
    ["best sellers", () => loadAdminBestSellers()],
    ["activity", () => loadAdminActivity()],
    ["order status", () => loadAdminOrderStatus()],
  ])("reports an outage of the %s as an error, and sends a lapsed login to sign in again", async (_what, load) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));
    expect(await load()).toEqual({ status: "error" });

    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));
    await expect(load()).rejects.toThrow("NEXT_REDIRECT /admin/login");
  });
});
