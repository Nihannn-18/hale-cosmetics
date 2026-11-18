import { existsSync } from "node:fs";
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
