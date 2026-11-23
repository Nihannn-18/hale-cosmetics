import { describe, expect, it } from "vitest";

import { adminNav, adminSubtitle, adminTitle, countLabel, formatToday, isAdminNavActive, menuCounts } from "@/lib/admin-nav";
import { aSummary } from "@/lib/overview-fixtures";

// Only pages that exist are listed, in the design's order.
describe("adminNav", () => {
  it("lists Overview, Appointments, Calendar, Orders, Products, Services, Raw materials, Invoices and Customers, in the design's order", () => {
    expect(adminNav).toEqual([
      { label: "Overview", href: "/admin" },
      { label: "Appointments", href: "/admin/appointments" },
      { label: "Calendar", href: "/admin/calendar" },
      { label: "Orders", href: "/admin/orders" },
      { label: "Products", href: "/admin/products" },
      { label: "Services", href: "/admin/services" },
      { label: "Raw materials", href: "/admin/materials" },
      { label: "Invoices", href: "/admin/invoices" },
      { label: "Customers", href: "/admin/customers" },
    ]);
  });
});

describe("isAdminNavActive", () => {
  it("makes the Overview active on /admin only, not on every page below it", () => {
    expect(isAdminNavActive("/admin", "/admin")).toBe(true);
    expect(isAdminNavActive("/admin/products", "/admin")).toBe(false);
  });

  it("keeps Appointments active on an appointment's page", () => {
    expect(isAdminNavActive("/admin/appointments/17", "/admin/appointments")).toBe(true);
  });

  it("makes any other item active on its own page and the pages below it", () => {
    expect(isAdminNavActive("/admin/products", "/admin/products")).toBe(true);
    expect(isAdminNavActive("/admin/products/4", "/admin/products")).toBe(true);
    expect(isAdminNavActive("/admin/productsx", "/admin/products")).toBe(false);
  });
});

describe("the Raw materials page in the menu", () => {
  it("is titled Raw materials, as the design does", () => {
    expect(adminTitle("/admin/materials")).toBe("Raw materials");
  });

  it("is active on its own page, whatever tab is open", () => {
    expect(isAdminNavActive("/admin/materials", "/admin/materials")).toBe(true);
    expect(isAdminNavActive("/admin/materialsx", "/admin/materials")).toBe(false);
    expect(isAdminNavActive("/admin/materials", "/admin/orders")).toBe(false);
  });
});

describe("the Invoices pages in the menu", () => {
  it("are titled as the design titles them: Invoices, and Invoice detail", () => {
    expect(adminTitle("/admin/invoices")).toBe("Invoices");
    expect(adminTitle("/admin/invoices/8")).toBe("Invoice detail");
  });

  it("are active on the list and on an invoice, and not on a look-alike", () => {
    expect(isAdminNavActive("/admin/invoices", "/admin/invoices")).toBe(true);
    expect(isAdminNavActive("/admin/invoices/8", "/admin/invoices")).toBe(true);
    expect(isAdminNavActive("/admin/invoicesx", "/admin/invoices")).toBe(false);
    expect(isAdminNavActive("/admin/invoices", "/admin/orders")).toBe(false);
  });
});

describe("the Customers pages in the menu", () => {
  it("are titled as the design titles them: Customers, and Customer", () => {
    expect(adminTitle("/admin/customers")).toBe("Customers");
    expect(adminTitle("/admin/customers/31")).toBe("Customer");
  });

  it("are active on the list and on a customer, and not on a look-alike", () => {
    expect(isAdminNavActive("/admin/customers", "/admin/customers")).toBe(true);
    expect(isAdminNavActive("/admin/customers/31", "/admin/customers")).toBe(true);
    expect(isAdminNavActive("/admin/customersx", "/admin/customers")).toBe(false);
    expect(isAdminNavActive("/admin/customers", "/admin/invoices")).toBe(false);
  });
});

describe("adminTitle", () => {
  it("titles the Overview", () => {
    expect(adminTitle("/admin")).toBe("Overview");
  });

  it("titles the catalogue pages as the design does", () => {
    expect(adminTitle("/admin/products")).toBe("Products");
    expect(adminTitle("/admin/products/new")).toBe("A new product");
    expect(adminTitle("/admin/products/4")).toBe("Product");
    expect(adminTitle("/admin/services")).toBe("Services");
    expect(adminTitle("/admin/services/new")).toBe("A new service");
    expect(adminTitle("/admin/services/2")).toBe("Service");
  });

  it("titles the appointment pages as the design does", () => {
    expect(adminTitle("/admin/appointments")).toBe("Appointments");
    expect(adminTitle("/admin/appointments/17")).toBe("Appointment");
  });

  it("titles the calendar as the design does", () => {
    expect(adminTitle("/admin/calendar")).toBe("Calendar");
  });

  it("titles the order pages", () => {
    expect(adminTitle("/admin/orders")).toBe("Orders");
    expect(adminTitle("/admin/orders/12")).toBe("Order");
  });

  it("titles a page it does not know Not found, as the board titles the dashboard's 404", () => {
    expect(adminTitle("/admin/somewhere-new")).toBe("Not found");
    expect(adminTitle("/admin")).toBe("Overview");
  });
});

// The grey line under the title in the top bar: the board draws one on the Overview, the lists of appointments, orders and customers, and the calendar.
describe("adminSubtitle", () => {
  it("is today's date on the Overview", () => {
    expect(adminSubtitle("/admin", "Tuesday 8 December 2026")).toBe("Tuesday 8 December 2026");
  });

  it("says what the Appointments and Orders lists hold", () => {
    expect(adminSubtitle("/admin/appointments", "x")).toBe("Requests, confirmations and what has already happened");
    expect(adminSubtitle("/admin/orders", "x")).toBe("Everything placed through the shop");
  });

  it("says what the Raw materials page holds, as the board does", () => {
    expect(adminSubtitle("/admin/materials", "x")).toBe("What you buy to make what you sell");
  });

  it("says who the Customers list holds", () => {
    expect(adminSubtitle("/admin/customers", "x")).toBe("Everyone who has ordered or asked for an appointment");
    expect(adminSubtitle("/admin/customers/31", "x")).toBe("");
  });

  it("says in a line what the Invoices, Products and Services lists hold, and nothing on an invoice's own page (a layout cannot see the record)", () => {
    expect(adminSubtitle("/admin/invoices", "x")).toBe("Raised from orders and appointments");
    expect(adminSubtitle("/admin/products", "x")).toBe("What your shop sells");
    expect(adminSubtitle("/admin/services", "x")).toBe("Treatments and consultations you offer");
    expect(adminSubtitle("/admin/invoices/8", "x")).toBe("");
    expect(adminSubtitle("/admin/products/4", "x")).toBe("");
  });

  it("says the Calendar holds confirmed appointments", () => {
    expect(adminSubtitle("/admin/calendar", "x")).toBe("Confirmed appointments");
  });

  it("is empty on a page whose board has none, and on the 404", () => {
    expect(adminSubtitle("/admin/orders/17", "x")).toBe("");
    expect(adminSubtitle("/admin/appointments/17", "x")).toBe("");
    expect(adminSubtitle("/admin/nowhere", "x")).toBe("");
  });
});

describe("formatToday", () => {
  it("writes the date the way the dashboard shows it, in Colombo time", () => {
    expect(formatToday(new Date("2026-11-08T05:00:00Z"))).toBe("Sunday 8 November 2026");
  });

  it("uses the date in Colombo, which is ahead of UTC by 5 hours 30 minutes", () => {
    expect(formatToday(new Date("2026-11-08T20:00:00Z"))).toBe("Monday 9 November 2026");
  });
});

describe("menuCounts", () => {
  it("counts what waits on four pages: the requests, the new orders, the low materials and the unpaid invoices, from the API's own summary", () => {
    const summary = { ...aSummary(), appointmentsAwaitingConfirmation: 2, ordersAwaitingConfirmation: 3, lowStockMaterials: 1, unpaidInvoices: { count: 4, amountOutstanding: "9000.00" } };

    expect(menuCounts(summary)).toEqual([
      { href: "/admin/appointments", count: 2, word: "waiting for you", tone: "amber" },
      { href: "/admin/orders", count: 3, word: "to confirm", tone: "amber" },
      { href: "/admin/materials", count: 1, word: "running low", tone: "clay" },
      { href: "/admin/invoices", count: 4, word: "unpaid", tone: "amber" },
    ]);
  });

  it("only names pages that are in the menu", () => {
    const hrefs = adminNav.map((item) => item.href) as string[];

    for (const entry of menuCounts(aSummary())) expect(hrefs).toContain(entry.href);
  });
});

describe("countLabel", () => {
  it("writes a count as it is up to 99 and 99+ above", () => {
    expect(countLabel(1)).toBe("1");
    expect(countLabel(99)).toBe("99");
    expect(countLabel(100)).toBe("99+");
    expect(countLabel(4000)).toBe("99+");
  });
});

describe("the search page's title", () => {
  it("is Search, and has no grey line", () => {
    expect(adminTitle("/admin/search")).toBe("Search");
    expect(adminSubtitle("/admin/search", "x")).toBe("");
  });
});
