import { describe, expect, it } from "vitest";

import { adminNav, adminTitle, formatToday, isAdminNavActive } from "@/lib/admin-nav";

// Only pages that exist are listed. Products and Services join with their pages (pull request 7), and the rest
// of the design's menu (appointments, orders, materials, invoices, customers) with their phases.
describe("adminNav", () => {
  it("lists the Overview", () => {
    expect(adminNav).toEqual([{ label: "Overview", href: "/admin" }]);
  });
});

describe("isAdminNavActive", () => {
  it("makes the Overview active on /admin only, not on every page below it", () => {
    expect(isAdminNavActive("/admin", "/admin")).toBe(true);
    expect(isAdminNavActive("/admin/products", "/admin")).toBe(false);
  });

  it("makes any other item active on its own page and the pages below it", () => {
    expect(isAdminNavActive("/admin/products", "/admin/products")).toBe(true);
    expect(isAdminNavActive("/admin/products/4", "/admin/products")).toBe(true);
    expect(isAdminNavActive("/admin/productsx", "/admin/products")).toBe(false);
  });
});

describe("adminTitle", () => {
  it("titles the Overview", () => {
    expect(adminTitle("/admin")).toBe("Overview");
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
