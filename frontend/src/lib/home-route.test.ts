import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(__dirname, "..", "app");

// The landing page has the public header and the footer but, unlike the other public pages, no padded column around it: its
// sections and the dark WhatsApp band run the full width, as in the design. So it has its own route group, (landing). The
// phase 1 holding page sat outside any group, which is why "/" once had no navigation and no way to sign in.
describe("the landing page's place in the app", () => {
  it("is in its own group, with the header and footer from its layout", () => {
    expect(existsSync(join(APP, "(landing)", "page.tsx"))).toBe(true);
    expect(existsSync(join(APP, "(landing)", "layout.tsx"))).toBe(true);
  });

  it("is not also a page in the padded public group, or a bare page outside every group", () => {
    expect(existsSync(join(APP, "(site)", "page.tsx"))).toBe(false);
    expect(existsSync(join(APP, "page.tsx"))).toBe(false);
  });
});
