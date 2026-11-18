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
    for (const missing of ["Invoices", "Customers"]) {
      expect(html).not.toContain(missing);
    }
  });

  it("marks the current page in the menu and titles the top bar after it", () => {
    const html = render("/admin");

    expect(html).toContain('aria-current="page"');
    expect(html).toContain("bg-sand-250");
    expect(html.match(/>Overview</g)).toHaveLength(2);
  });
});
