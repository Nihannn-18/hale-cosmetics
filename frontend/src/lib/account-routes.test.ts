import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SITE = join(__dirname, "..", "app", "(site)");

// The track page and the account pages sit in the public site group, so they get the shop's header and footer, and the
// links that lead to them (the header, the footer, the confirmation, a row of the order list) lead to pages that exist.
describe("the track and account pages' place in the app", () => {
  it.each(["track", "account", join("account", "orders", "[orderNo]")])("has a page for /%s inside the public site group", (route) => {
    expect(existsSync(join(SITE, route, "page.tsx"))).toBe(true);
  });
});

// Log in and Create an account are full-page screens with their own frame (the split photograph), so they sit in the bare `(auth)` group:
// in the public site group they would get the navigation pill and the footer on top of it.
const APP = join(__dirname, "..", "app");

describe("the log in and create-an-account pages' place in the app", () => {
  it.each(["login", "register"])("has the %s page in the (auth) group and not in the public site group", (route) => {
    expect(existsSync(join(APP, "(auth)", "account", route, "page.tsx"))).toBe(true);
    expect(existsSync(join(SITE, "account", route, "page.tsx"))).toBe(false);
  });

  it("gives the (auth) group a layout that draws nothing but the page container the screens' breakpoints measure", () => {
    const layout = readFileSync(join(APP, "(auth)", "layout.tsx"), "utf8");

    expect(layout).toContain("@container/page");
    expect(layout).not.toMatch(/SiteHeader|SiteFooter|SiteChrome/);
  });
});
