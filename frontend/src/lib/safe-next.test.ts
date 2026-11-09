import { describe, expect, it } from "vitest";

import { safeNext } from "@/lib/safe-next";

// After login the page can send the person back to where they were, through ?next=/something. Anyone can put
// anything in that address, so only a path on this site is followed. Otherwise a link to the login page could
// send a freshly logged-in person to a look-alike site.
describe("safeNext", () => {
  it.each(["/shop", "/shop/4", "/account", "/admin/products?page=2", "/shop?category=3&q=serum"])(
    "follows the path %s on this site",
    (path) => {
      expect(safeNext(path, "/account")).toBe(path);
    },
  );

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "evil.example/path",
    "shop",
    "",
    " /shop",
    "/shop\nSet-Cookie: x=1",
    "/\tevil",
    "///evil.example",
  ])("falls back for %j", (value) => {
    expect(safeNext(value, "/account")).toBe("/account");
  });

  it("falls back when there is no next at all", () => {
    expect(safeNext(undefined, "/admin")).toBe("/admin");
  });

  it("uses the first value when the parameter is repeated", () => {
    expect(safeNext(["/shop", "https://evil.example"], "/account")).toBe("/shop");
    expect(safeNext(["https://evil.example", "/shop"], "/account")).toBe("/account");
  });
});
