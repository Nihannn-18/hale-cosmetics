import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { StockTabs } from "@/components/stock-tabs";
import { STOCK_TABS } from "@/lib/inventory";

// The tabs of the Raw materials page (Admin-v2-Materials), as links so each has an address.
describe("StockTabs", () => {
  it("lists the board's five tabs in its order, each linking to its own address", () => {
    const html = renderToStaticMarkup(<StockTabs tab="materials" />);

    const links = [...html.matchAll(/<a [^>]*?href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((match) => [match[2], match[1]]);
    expect(links).toEqual([
      ["Materials", "/admin/materials"],
      ["Purchases", "/admin/materials?tab=purchases"],
      ["Suppliers", "/admin/materials?tab=suppliers"],
      ["Stock movements", "/admin/materials?tab=movements"],
      ["Reports", "/admin/materials?tab=reports"],
    ]);
  });

  it("is a labelled navigation over a hairline, and scrolls inside itself on a narrow screen", () => {
    const html = renderToStaticMarkup(<StockTabs tab="materials" />);

    expect(html).toContain('aria-label="Raw material sections"');
    expect(html).toContain("overflow-x-auto border-b border-line-1");
  });

  it("marks the chosen tab as the current page, in ink and bold with its line drawn, and only that one", () => {
    for (const chosen of STOCK_TABS) {
      const html = renderToStaticMarkup(<StockTabs tab={chosen.key} />);
      const tag = (label: string) => html.match(new RegExp(`<a [^>]*>${label}</a>`))?.[0] ?? "";

      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      expect(tag(chosen.label)).toContain('aria-current="page"');
      expect(tag(chosen.label)).toContain("font-semibold text-ink after:scale-x-100");
      for (const other of STOCK_TABS.filter((tab) => tab.key !== chosen.key)) {
        expect(tag(other.label), other.label).not.toContain("aria-current");
        expect(tag(other.label), other.label).toContain("font-medium text-ink-3");
        expect(tag(other.label), other.label).toContain("after:scale-x-0");
      }
    }
  });

  it("draws each tab 42 px high with a 2 px line 10 px in from its sides, and 44 px on a touch screen", () => {
    const html = renderToStaticMarkup(<StockTabs tab="materials" />);

    expect(html).toContain("h-[42px]");
    expect(html).toContain("after:inset-x-2.5 after:-bottom-px after:h-0.5");
    expect(html).toContain("pointer-coarse:min-h-11");
  });

  it("draws no counts after the words: the API sends a page at a time", () => {
    const html = renderToStaticMarkup(<StockTabs tab="materials" />);

    expect(html).not.toMatch(/>\d+</);
  });
});
