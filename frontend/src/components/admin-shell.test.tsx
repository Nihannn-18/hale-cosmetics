import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminShell } from "@/components/admin-shell";

let pathname = "/admin";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => pathname,
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}));

function render(path = "/admin") {
  pathname = path;
  return renderToStaticMarkup(
    <AdminShell today="Sunday 8 November 2026">
      <p>The page</p>
    </AdminShell>,
  );
}

describe("AdminShell", () => {
  it("frames the page with a menu, a top bar and a way to sign out", () => {
    const html = render();

    expect(html).toContain("The page");
    expect(html).toContain('aria-label="Dashboard"');
    expect(html).toContain(">Owner<");
    expect(html).toContain("Sunday 8 November 2026");
    expect(html).toContain(">Sign out<");
  });

  it("lists only the pages that exist", () => {
    const html = render();

    expect(html).toContain(">Overview<");
    expect(html).toContain(">Appointments<");
    expect(html).toContain(">Calendar<");
    expect(html).toContain(">Orders<");
    expect(html).toContain(">Raw materials<");
    expect(html).toContain(">Invoices<");
    expect(html).toContain(">Customers<");
  });

  it("marks the current page in the menu and titles the top bar after it", () => {
    const html = render("/admin");

    expect(html).toContain('aria-current="page"');
    expect(html).toContain("bg-sand-250");
    expect(html.match(/>Overview</g)).toHaveLength(2);
  });

  // The page's one h1 is the top bar's title, the heading a screen reader jumps to first. (The pages' own headings are h2.)
  it("has exactly one h1, the page's title in the top bar", () => {
    for (const [path, title] of [["/admin", "Overview"], ["/admin/orders", "Orders"], ["/admin/invoices/7", "Invoice detail"], ["/admin/customers", "Customers"]]) {
      const html = render(path);

      expect(html.match(/<h1[ >]/g), path).toHaveLength(1);
      expect(html, path).toMatch(new RegExp(`<h1 [^>]*font-display[^>]*>${title}</h1>`));
    }
  });

  // From 768 px a side menu; on a phone it would take half the width and the page would scroll sideways, so the menu goes above the
  // page in a row that scrolls inside itself.
  it("is one column on a phone and a side menu from 768 px", () => {
    const html = render();

    expect(html).toMatch(/<div class="[^"]*grid-cols-1[^"]*md:grid-cols-\[184px_minmax\(0,1fr\)\]/);
    expect(html).toMatch(/<aside class="[^"]*border-b[^"]*md:sticky[^"]*md:h-screen[^"]*md:border-r/);
  });

  it("lays the menu out as a row that scrolls inside itself on a phone, and as a column from 768 px", () => {
    const html = render();

    expect(html).toMatch(/<nav aria-label="Dashboard" class="[^"]*overflow-x-auto[^"]*md:flex-col[^"]*md:overflow-visible/);
    expect(html).toMatch(/<a [^>]*class="[^"]*min-h-11[^"]*flex-none[^"]*md:min-h-10/);
  });

  it("keeps Sign out a 44 px target on a phone and puts it under the menu from 768 px", () => {
    const html = render();

    expect(html).toMatch(/<button [^>]*class="[^"]*min-h-11[^"]*md:order-last[^"]*md:min-h-10[^"]*">Sign out/);
  });
});
