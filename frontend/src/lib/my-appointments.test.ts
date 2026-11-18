import { afterEach, describe, expect, it, vi } from "vitest";

import {
  BOOKINGS_PAGE_SIZE,
  accountTabHref,
  bookingWhen,
  loadMyAppointments,
  looksLikeAnAppointmentSummary,
  parseAccountTab,
  type AppointmentSummary,
} from "@/lib/my-appointments";

const redirect = vi.fn((path: string) => {
  throw new Error(`NEXT_REDIRECT ${path}`);
});

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => ({ value: "the-token" }) }) }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  redirect: (path: string) => redirect(path),
  unstable_rethrow: (error: unknown) => {
    if (error instanceof Error && error.message.startsWith("NEXT_REDIRECT")) throw error;
  },
}));

function mockFetch(impl: (input: string, init?: RequestInit) => Promise<Response>) {
  const fetchMock = vi.fn(impl);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  redirect.mockClear();
});

const ROW: AppointmentSummary = {
  refNo: "BKG-000045",
  type: "TREATMENT",
  status: "REQUESTED",
  serviceName: "Hydra Facial",
  requestedStart: "2026-11-14T05:30:00Z",
  createdAt: "2026-11-10T04:00:00Z",
};

const page = (items: unknown[], overrides: Record<string, unknown> = {}) => ({
  items,
  page: 0,
  size: BOOKINGS_PAGE_SIZE,
  totalItems: items.length,
  totalPages: 1,
  ...overrides,
});

describe("looksLikeAnAppointmentSummary", () => {
  it("accepts a row, with or without a service and a confirmed time", () => {
    expect(looksLikeAnAppointmentSummary(ROW)).toBe(true);
    const bare = { ...ROW } as Partial<AppointmentSummary>;
    delete bare.serviceName;
    expect(looksLikeAnAppointmentSummary(bare)).toBe(true);
    expect(looksLikeAnAppointmentSummary({ ...ROW, status: "CONFIRMED", confirmedStart: "2026-11-15T05:30:00Z" })).toBe(true);
  });

  it("refuses anything that is not a row", () => {
    const bad: unknown[] = [null, "BKG-1", [], {}, { ...ROW, refNo: 5 }, { ...ROW, status: "RESCHEDULED" }, { ...ROW, type: "SPA" }, { ...ROW, requestedStart: undefined }, { ...ROW, createdAt: 1 }, { ...ROW, serviceName: 5 }, { ...ROW, confirmedStart: 5 }];
    for (const value of bad) expect(looksLikeAnAppointmentSummary(value), JSON.stringify(value)).toBe(false);
  });
});

describe("loadMyAppointments", () => {
  it("asks for the page (counted from 0 for the API) and passes the login cookie on", async () => {
    const fetchMock = mockFetch(async () => Response.json(page([ROW])));

    await loadMyAppointments(3);

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/me/appointments?page=2&size=20");
    expect((fetchMock.mock.calls[0][1]?.headers as Record<string, string>).Cookie).toBe("hale_session=the-token");
  });

  it("gives the rows and how many pages there are", async () => {
    mockFetch(async () => Response.json(page([ROW], { page: 1, totalItems: 25, totalPages: 2 })));

    expect(await loadMyAppointments(2)).toEqual({ status: "ready", bookings: [ROW], totalPages: 2 });
  });

  it("sends a lapsed login to the login page and the owner to the dashboard", async () => {
    mockFetch(async () => Response.json({ code: "UNAUTHENTICATED", message: "x", fieldErrors: [] }, { status: 401 }));
    await expect(loadMyAppointments(1)).rejects.toThrow("NEXT_REDIRECT /account/login");

    mockFetch(async () => Response.json({ code: "FORBIDDEN", message: "x", fieldErrors: [] }, { status: 403 }));
    await expect(loadMyAppointments(1)).rejects.toThrow("NEXT_REDIRECT /admin");
  });

  it("reports an outage, or an answer that is not a page of rows, as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetch(async () => new Response("", { status: 503 }));
    expect(await loadMyAppointments(1)).toEqual({ status: "error" });

    mockFetch(async () => Response.json(page([ROW, { refNo: "BKG-2" }])));
    expect(await loadMyAppointments(1)).toEqual({ status: "error" });

    mockFetch(async () => Response.json({ hello: "world" }));
    expect(await loadMyAppointments(1)).toEqual({ status: "error" });

    mockFetch(async () => Response.json(page([ROW], { totalPages: "2" })));
    expect(await loadMyAppointments(1)).toEqual({ status: "error" });
  });
});

// The design's row: "14 Nov 2026, 11.00 · BKG-…". A confirmed appointment shows the time the owner confirmed, anything else
// the time that was asked for.
describe("bookingWhen", () => {
  it("shows the time that was asked for, in Colombo time, for a request", () => {
    expect(bookingWhen(ROW)).toBe("14 Nov 2026, 11.00");
  });

  it("shows the confirmed time once there is one", () => {
    expect(bookingWhen({ ...ROW, confirmedStart: "2026-11-15T08:30:00Z" })).toBe("15 Nov 2026, 14.00");
  });
});

describe("parseAccountTab", () => {
  it("is the bookings tab only for bookings, and orders for everything else", () => {
    expect(parseAccountTab("bookings")).toBe("bookings");
    expect(parseAccountTab("orders")).toBe("orders");
    for (const value of [undefined, "", "Bookings", "x", ["x"]]) expect(parseAccountTab(value as string | string[] | undefined), String(value)).toBe("orders");
  });

  it("takes the first when the address repeats it", () => {
    expect(parseAccountTab(["bookings", "orders"])).toBe("bookings");
    expect(parseAccountTab(["orders", "bookings"])).toBe("orders");
  });
});

describe("accountTabHref", () => {
  it("keeps the orders address as it was, and adds the tab only for bookings", () => {
    expect(accountTabHref("orders", 1)).toBe("/account");
    expect(accountTabHref("orders", 3)).toBe("/account?page=3");
    expect(accountTabHref("bookings", 1)).toBe("/account?tab=bookings");
    expect(accountTabHref("bookings", 2)).toBe("/account?tab=bookings&page=2");
  });
});
