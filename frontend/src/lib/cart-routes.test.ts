import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SITE = join(__dirname, "..", "app", "(site)");

// The cart, checkout and confirmation pages sit in the public site group, so they get the shop's header and footer (and
// with them the cart icon), and the cart's own links lead to pages that exist.
describe("the cart pages' place in the app", () => {
  it.each(["cart", "checkout", join("checkout", "confirmed")])("has a page for /%s inside the public site group", (route) => {
    expect(existsSync(join(SITE, route, "page.tsx"))).toBe(true);
  });
});
