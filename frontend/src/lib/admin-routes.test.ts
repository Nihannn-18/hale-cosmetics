import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(__dirname, "..", "app", "admin", "(app)");

// The owner's order pages sit inside the dashboard's frame (the side menu and top bar), which needs the owner's login.
describe("the dashboard's order pages' place in the app", () => {
  it.each(["orders", join("orders", "[id]")])("has a page for /admin/%s inside the dashboard frame", (route) => {
    expect(existsSync(join(APP, route, "page.tsx"))).toBe(true);
  });
});

// The owner's invoice pages sit inside the dashboard's frame too.
describe("the dashboard's invoice pages' place in the app", () => {
  it.each(["invoices", join("invoices", "[id]")])("has a page for /admin/%s inside the dashboard frame", (route) => {
    expect(existsSync(join(APP, route, "page.tsx"))).toBe(true);
  });
});

// The owner's customer pages sit inside the dashboard's frame too.
describe("the dashboard's customer pages' place in the app", () => {
  it.each(["customers", join("customers", "[id]")])("has a page for /admin/%s inside the dashboard frame", (route) => {
    expect(existsSync(join(APP, route, "page.tsx"))).toBe(true);
  });
});

// An address under /admin that is none of the dashboard's pages is the dashboard's own 404, inside the frame: without the catch-all page
// Next answers it with the site's 404 outside the dashboard (the shop's header and footer).
describe("the dashboard's 404", () => {
  it("has a catch-all page inside the dashboard frame that is a not-found, and a not-found page to show", () => {
    const page = join(APP, "[...slug]", "page.tsx");

    expect(existsSync(page)).toBe(true);
    expect(readFileSync(page, "utf8")).toMatch(/notFound\(\)/);
    expect(existsSync(join(APP, "not-found.tsx"))).toBe(true);
  });

  it("is not shadowed by a page of the owner's sign in, which is outside the frame", () => {
    expect(existsSync(join(APP, "..", "login", "page.tsx"))).toBe(true);
    expect(existsSync(join(APP, "login"))).toBe(false);
  });
});
