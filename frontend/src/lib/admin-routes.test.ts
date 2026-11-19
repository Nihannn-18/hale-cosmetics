import { existsSync } from "node:fs";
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
