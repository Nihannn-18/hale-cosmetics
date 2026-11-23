import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminShell } from "@/components/admin-shell";
import { aSummary } from "@/lib/overview-fixtures";

let pathname = "/admin";

vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  usePathname: () => pathname,
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}));

function render(path = "/admin", summary: Parameters<typeof AdminShell>[0]["summary"] = null) {
  pathname = path;
  return renderToStaticMarkup(
    <AdminShell today="Tuesday 8 December 2026" owner="owner@halecosmetics.lk" summary={summary}>
      <p>The page</p>
    </AdminShell>,
  );
}

const MENU = ["Overview", "Appointments", "Calendar", "Orders", "Products", "Services", "Raw materials", "Invoices", "Customers"];

// The dashboard's frame (Admin-v2-Core): a dark side menu with a gliding lens, a white top bar and the page on a near-white ground.
describe("AdminShell", () => {
  it("frames the page with a menu, a top bar, who is signed in and a way to sign out", () => {
    const html = render();

    expect(html).toContain("The page");
    expect(html).toContain('aria-label="Dashboard"');
    expect(html).toContain("owner@halecosmetics.lk");
    expect(html).toContain("Tuesday 8 December 2026");
    expect(html).toMatch(/<button [^>]*type="button"[^>]*>[\s\S]*?Sign out<\/button>/);
  });

  it("lists the nine pages in the board's order, each with an icon", () => {
    const html = render();
    const labels = [...html.matchAll(/<a [^>]*href="\/admin[^"]*"[^>]*>[\s\S]*?<\/svg><\/span>([^<]+)<\/a>/g)].map((match) => match[1]);

    expect(labels).toEqual(MENU);
  });

  it("draws the menu dark, with the white logo, and the page on near-white under a white top bar", () => {
    const html = render();

    expect(html).toContain("bg-menu");
    expect(html).toContain('src="/_next/image?url=%2Flogo-white.png');
    expect(html).toContain("bg-paper-2");
    expect(html).toMatch(/<header class="[^"]*border-b border-line-1 bg-paper /);
  });

  it("marks the current page in the menu in white and bolder, and the others at 68 percent", () => {
    const html = render("/admin/orders");

    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/class="[^"]*font-semibold text-paper[^"]*"[^>]*>|class="[^"]*font-semibold text-paper[^"]*"[^>]*aria-current="page"/);
    expect(html.match(/font-medium text-paper\/68/g)).toHaveLength(MENU.length - 1);
  });

  it("holds the lens behind the current page: one 42 px row and 2 px of gap for each place down the menu", () => {
    for (const [path, index] of [["/admin", 0], ["/admin/appointments/17", 1], ["/admin/orders", 3], ["/admin/customers", 8]] as const) {
      expect(render(path), path).toContain(`transform:translateY(${index * 44}px)`);
    }
  });

  it("makes the lens glass, and gives it no opacity on a page that is not in the menu (the dashboard's 404)", () => {
    const found = render("/admin/orders");
    const lost = render("/admin/nowhere");

    expect(found).toMatch(/<div aria-hidden="true" data-lens="" class="glass-lens[^"]*opacity-100/);
    expect(lost).toMatch(/<div aria-hidden="true" data-lens="" class="glass-lens[^"]*opacity-0/);
    expect(lost).not.toContain('aria-current="page"');
  });

  it("glides the lens in 420 ms and not at all for reduced motion", () => {
    const html = render();

    expect(html).toContain("duration-[420ms]");
    expect(html).toContain("motion-reduce:transition-none");
  });

  it("is a strip above the page below 900 px of the page, where the lens settles on the active item itself", () => {
    const html = render();

    expect(html).toContain("@max-[900px]/page:grid-cols-1");
    expect(html).toContain("@max-[900px]/page:flex-row");
    expect(html).toContain("@max-[900px]/page:hidden");
    expect(html).toContain("@max-[900px]/page:aria-[current=page]:glass-lens");
  });

  it("keeps the strip as tall as its own content on a short page, and gives the leftover height to the page (not to the strip)", () => {
    expect(render()).toContain("@max-[900px]/page:grid-rows-[auto_minmax(0,1fr)]");
  });

  it("puts Sign out at the right end of the strip on a narrow page, and keeps it a 44 px target on a touch screen", () => {
    const html = render();

    expect(html).toContain("@max-[900px]/page:absolute @max-[900px]/page:z-20 @max-[900px]/page:right-3");
    expect(html).toMatch(/<button [^>]*class="[^"]*pointer-coarse:min-h-11[^"]*"[^>]*>[\s\S]*?Sign out/);
  });

  it("keeps the logo above the strip on a narrow page too, where Sign out sits at its right", () => {
    const html = render();

    expect(html).toMatch(/<div class="px-3 pb-5 pt-1\.5"><img [^>]*alt="Hale Cosmetics"/);
  });

  it("keeps every menu link 44 px high on a touch screen", () => {
    expect(render().match(/pointer-coarse:min-h-11/g)?.length).toBeGreaterThanOrEqual(MENU.length + 1);
  });

  // The page's one h1 is the top bar's title, the heading a screen reader jumps to first. (The pages' own headings are h2.)
  it("has exactly one h1, the page's title in the top bar", () => {
    for (const [path, title] of [["/admin", "Overview"], ["/admin/appointments", "Appointments"], ["/admin/orders", "Orders"], ["/admin/invoices/7", "Invoice detail"], ["/admin/nowhere", "Not found"]]) {
      const html = render(path);

      expect(html.match(/<h1[ >]/g), path).toHaveLength(1);
      expect(html, path).toMatch(new RegExp(`<h1 [^>]*text-\\[18px\\][^>]*font-semibold[^>]*>${title}</h1>`));
    }
  });

  it("shows the grey line under the title where the board has one, and hides it on a phone", () => {
    expect(render("/admin")).toMatch(/<p class="[^"]*@max-\[560px\]\/page:hidden[^"]*">Tuesday 8 December 2026<\/p>/);
    expect(render("/admin/orders")).toContain("Everything placed through the shop");
    expect(render("/admin/products")).toContain("What your shop sells");
    expect(render("/admin/products/4")).not.toMatch(/<p class="text-\[13px\] text-ink-3/);
  });

  it("draws no 'N waiting' chip: the frame is a layout, so a count here would go stale after every Confirm", () => {
    expect(render()).not.toMatch(/waiting</);
  });

  it("pads the page 28 px, 20 below 900 px of the page and 14 below 560", () => {
    const html = render();

    expect(html).toContain("p-7 @max-[900px]/page:p-5 @max-[560px]/page:p-3.5");
  });

  it("is its own page container, which the tables and the cards' columns measure", () => {
    expect(render()).toContain("@container/page");
  });

  // From 900 to 1148 px of screen the menu takes 248 px and the page has less than 900 px left; a table measured against the whole screen
  // kept its columns there and ran past the right edge (orders, appointments and invoices at 1024 px). The same name on the column beside the
  // menu makes the nearest container, the column, the one they measure; the menu and the grid still measure the screen.
  it("makes the column beside the menu a page container too, so a table measures the room it has and not the screen", () => {
    const html = render();

    expect(html).toMatch(/<div class="@container\/page min-w-0"><header/);
    expect(html.match(/@container\/page(?![-\w])/g)?.length).toBe(2);
  });

  it("uses only the v2 look: no first-round token, font or capitals", () => {
    const html = render();

    for (const old of ["espresso", "champagne", "ivory", "sand-", "font-display", "uppercase", "hairline"]) expect(html, old).not.toContain(old);
  });
});

// The menu's counts, the active item's accent and the search box in the top bar (decided with the developer on 2026-11-23).
describe("AdminShell: the counts, the accent and the search", () => {
  const summary = () => ({ ...aSummary(), appointmentsAwaitingConfirmation: 2, ordersAwaitingConfirmation: 3, lowStockMaterials: 1, unpaidInvoices: { count: 4, amountOutstanding: "9000.00" } });

  it("draws a count beside the four pages that have something waiting, in a pill, and not beside the others", () => {
    const html = render("/admin", summary());

    for (const [word, count] of [["waiting for you", 2], ["to confirm", 3], ["running low", 1], ["unpaid", 4]] as const) {
      expect(html, word).toContain(`>${count} ${word}</span>`);
      expect(html, word).toMatch(new RegExp(`aria-hidden="true" class="ml-auto[^"]*"[^>]*>${count}</span>`));
    }
    expect(html.match(/ml-auto inline-flex/g)).toHaveLength(4);
  });

  it("draws no count for a page with nothing waiting, or when the counts could not be read", () => {
    expect(render("/admin", { ...summary(), lowStockMaterials: 0 }).match(/ml-auto inline-flex/g)).toHaveLength(3);
    expect(render("/admin", null)).not.toContain("ml-auto inline-flex");
  });

  it("describes the link by its count for a screen reader and leaves the link's own name as the page's name", () => {
    const html = render("/admin", summary());

    expect(html).toMatch(/<a [^>]*href="\/admin\/orders"[^>]*aria-describedby="menu-count-Orders"[^>]*>|<a [^>]*aria-describedby="menu-count-Orders"[^>]*href="\/admin\/orders"/);
    expect(html).toContain('id="menu-count-Orders" hidden="">3 to confirm');
    expect(html).toMatch(/<\/svg><\/span>Orders<span aria-hidden="true"/);
  });

  it("colours the count amber for what waits on the owner and clay for the stock running low", () => {
    const html = render("/admin", summary());

    expect(html).toMatch(/bg-clay-tint text-clay[^>]*>1<\/span>/);
    expect(html.match(/bg-amber-tint text-amber/g)).toHaveLength(3);
  });

  it("writes a big count as 99+ so it never widens the menu", () => {
    expect(render("/admin", { ...summary(), ordersAwaitingConfirmation: 120 })).toContain(">99+</span>");
  });

  it("marks the current page with a fern bar and a fern icon, on a wide page", () => {
    const html = render("/admin/orders");

    expect(html).toContain("@min-[900px]/page:before:bg-fern-2");
    expect(html.match(/before:bg-fern-2/g)).toHaveLength(1);
    expect(html.match(/text-fern-2 opacity-100/g)).toHaveLength(1);
  });

  it("has a search box in the top bar on a wide page and a search button on a narrow one, both going to the search page", () => {
    const html = render();

    expect(html).toMatch(/<form role="search"[^>]*action="\/admin\/search" method="get">/);
    expect(html).toContain('aria-label="Search the dashboard"');
    expect(html).toContain('placeholder="Search orders, invoices, customers"');
    expect(html).toMatch(/<a [^>]*aria-label="Search the dashboard"[^>]*href="\/admin\/search"|<a [^>]*href="\/admin\/search"[^>]*aria-label="Search the dashboard"/);
    expect(html).toContain("hidden w-[300px] flex-none @min-[900px]/page:block");
    expect(html).toContain("@min-[900px]/page:hidden");
  });

  it("makes the search button 44 px on a touch screen", () => {
    expect(render()).toContain("pointer-coarse:size-11");
  });

  it("titles the search page Search and has no page lit in the menu for it", () => {
    const html = render("/admin/search");

    expect(html).toContain(">Search</h1>");
    expect(html).not.toContain('aria-current="page"');
  });
});
