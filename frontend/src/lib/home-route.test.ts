import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(__dirname, "..", "app");

// The home page lives in the (site) group so it gets the public header and footer. The phase 1 holding page sat
// outside the group, which is why "/" had no navigation and no way to sign in.
describe("the home page's place in the app", () => {
  it("is inside the public site group, with the header and footer", () => {
    expect(existsSync(join(APP, "(site)", "page.tsx"))).toBe(true);
  });

  it("is not also a bare page outside the group", () => {
    expect(existsSync(join(APP, "page.tsx"))).toBe(false);
  });
});
