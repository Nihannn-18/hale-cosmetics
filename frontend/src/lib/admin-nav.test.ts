import { describe, expect, it } from "vitest";

import { adminNav, adminTitle, formatToday, isAdminNavActive } from "@/lib/admin-nav";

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
    expect(adminTitle("/admin/products/new")).toBe("Product");
    expect(adminTitle("/admin/products/4")).toBe("Product");
    expect(adminTitle("/admin/services")).toBe("Services");
    expect(adminTitle("/admin/services/new")).toBe("Service");
    expect(adminTitle("/admin/services/2")).toBe("Service");
  });

  it("titles the appointment pages as the design does", () => {
    expect(adminTitle("/admin/appointments")).toBe("Appointment inbox");
    expect(adminTitle("/admin/appointments/17")).toBe("Appointment detail");
  });

  it("titles the calendar as the design does", () => {
    expect(adminTitle("/admin/calendar")).toBe("Calendar");
  });

  it("titles the order pages", () => {
    expect(adminTitle("/admin/orders")).toBe("Orders");
    expect(adminTitle("/admin/orders/12")).toBe("Order");
  });

  it("falls back to Overview for a page it does not know", () => {
    expect(adminTitle("/admin/somewhere-new")).toBe("Overview");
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
