import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { StockTabs } from "@/components/stock-tabs";
import { STOCK_TABS } from "@/lib/inventory";

// The tabs of the Raw materials page, as links so each has an address.
describe("StockTabs", () => {
  it("lists Materials, Movements, Low stock, Monthly report and Suppliers in that order, each linking to its own address", () => {
    const html = renderToStaticMarkup(<StockTabs tab="materials" />);

    const links = [...html.matchAll(/<a [^>]*?href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((match) => [match[2], match[1]]);
    expect(links).toEqual([
      ["Materials", "/admin/materials"],
      ["Movements", "/admin/materials?tab=movements"],
      ["Low stock", "/admin/materials?tab=low-stock"],
      ["Monthly report", "/admin/materials?tab=report"],
      ["Suppliers", "/admin/materials?tab=suppliers"],
    ]);
  });

  it("is a labelled navigation", () => {
    expect(renderToStaticMarkup(<StockTabs tab="materials" />)).toContain('aria-label="Raw material sections"');
  });

  it("marks the chosen tab as the current page and draws it dark, and only that one", () => {
    for (const chosen of STOCK_TABS) {
      const html = renderToStaticMarkup(<StockTabs tab={chosen.key} />);

      expect(html.match(/aria-current="page"/g)).toHaveLength(1);
      expect(html).toMatch(new RegExp(`aria-current="page"[^>]*bg-espresso-900[^>]*>${chosen.label}<`));
      for (const other of STOCK_TABS.filter((tab) => tab.key !== chosen.key)) {
        expect(html).not.toMatch(new RegExp(`aria-current="page"[^>]*>${other.label}<`));
        expect(html).toMatch(new RegExp(`border-espresso-900/20[^>]*>${other.label}<`));
      }
    }
  });

  it("keeps the design's pill: 34px high, 3px corners, 12px text", () => {
    const html = renderToStaticMarkup(<StockTabs tab="materials" />);

    expect(html).toContain("min-h-[34px]");
    expect(html).toContain("rounded-[3px]");
    expect(html).toContain("text-[12px]");
  });
});
