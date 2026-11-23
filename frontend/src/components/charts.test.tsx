import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ColumnChart, RankedBars, SegmentBar, type Column } from "@/components/charts";

const SERIES = [
  { key: "a", label: "Products", swatch: "bg-fern" },
  { key: "b", label: "Treatments", swatch: "bg-fern-2" },
];

const COLUMNS: Column[] = [
  { key: "2026-09", label: "Sep", values: [1000, 500], words: "September: 1,500" },
  { key: "2026-10", label: "Oct", values: [3000, 0], words: "October: 3,000" },
  { key: "2026-11", label: "Nov", values: [2000, 1000], words: "November: 3,000", state: "current" },
  { key: "2026-12", label: "Dec", values: [700, 300], words: "December: nothing yet", state: "future" },
];

const TABLE = { caption: "Sales", heads: ["Month", "Products", "Treatments"], rows: [["Sep", "1", "2"], ["Oct", "3", "4"], ["Nov", "5", "6"], ["Dec", "7", "8"]] };

const chart = (mode: "stacked" | "grouped", columns = COLUMNS) => renderToStaticMarkup(<ColumnChart label="Sales by month" series={SERIES} columns={columns} mode={mode} table={TABLE} />);

describe("ColumnChart", () => {
  it("is an image with a label that says what it shows, and a table of the same figures for a screen reader", () => {
    const out = chart("stacked");

    expect(out).toMatch(/<div role="img" aria-label="Sales by month"/);
    expect(out).toContain("<caption>Sales</caption>");
    expect(out.match(/<tr>/g)).toHaveLength(5);
    // The table sits inside a hidden box: a table with sr-only on itself ignores its 1 px width and widens the page (found at 390 px).
    expect(out).toMatch(/<div class="sr-only"><table><caption>/);
  });

  it("is HTML and not a picture that scales, so its words stay a real size at any width", () => {
    const out = chart("stacked");

    expect(out).not.toContain("<svg");
    expect(out).toContain("text-[12px]");
    expect(out).toContain("text-[11px]");
  });

  it("draws a group for each column, with what it says when pointed at", () => {
    const out = chart("stacked");

    expect(out.match(/data-column=/g)).toHaveLength(4);
    expect(out).toContain('title="September: 1,500"');
    expect(out).toContain('title="December: nothing yet"');
  });

  it("stacks a column's series into one bar each, and leaves a zero out and a future month empty", () => {
    const out = chart("stacked");

    // Sep: 2 bars, Oct: 1 (the second is zero), Nov: 2, Dec: none (future).
    expect(out.match(/chart-grow[^"]*bg-fern"/g)).toHaveLength(3);
    expect(out.match(/chart-grow[^"]*bg-fern-2"/g)).toHaveLength(2);
    const dec = out.slice(out.indexOf('data-column="2026-12"'), out.indexOf("</div></div>", out.indexOf('data-column="2026-12"')));
    expect(dec).not.toContain("chart-grow");
  });

  it("makes a bar as tall as its share of the axis, and stacks them bottom to top", () => {
    const out = chart("stacked");
    const september = out.slice(out.indexOf('data-column="2026-09"'), out.indexOf('data-column="2026-10"'));
    const october = out.slice(out.indexOf('data-column="2026-10"'), out.indexOf('data-column="2026-11"'));

    // The axis ends on 5,000: September's 1,000 and 500 are 20% and 10%, October's 3,000 is 60%.
    expect([...september.matchAll(/height:([\d.]+)%/g)].map((match) => Number(match[1]))).toEqual([20, 10]);
    expect([...october.matchAll(/height:([\d.]+)%/g)].map((match) => Number(match[1]))).toEqual([60]);
    expect(september).toContain("flex-col-reverse");
  });

  it("puts the gridlines a quarter of the plot apart, from the baseline to the top", () => {
    const out = chart("stacked");

    expect([...out.matchAll(/border-t border-line-(?:2|soft)" style="bottom:(\d+)%"/g)].map((match) => Number(match[1]))).toEqual([0, 25, 50, 75, 100]);
  });

  it("ends the axis on a round number above the biggest column and draws its five lines", () => {
    const out = chart("stacked");

    expect(out.match(/border-t border-line-(?:2|soft)/g)).toHaveLength(5);
    expect(out).toContain(">5k<");
    expect(out).toContain(">0<");
    expect(out).toContain(">2.5k<");
  });

  it("marks the current month with a pale fern band and a bold label, and the others plainly", () => {
    const out = chart("stacked");

    expect(out.match(/bg-fern-tint/g)).toHaveLength(1);
    const nov = out.slice(out.indexOf('data-column="2026-11"'), out.indexOf('data-column="2026-12"'));
    const dec = out.slice(out.indexOf('data-column="2026-12"'), out.indexOf("</div></div></div>", out.indexOf('data-column="2026-12"')));
    expect(nov).toContain("bg-fern-tint");
    expect(dec).not.toContain("bg-fern-tint");
    expect(out).toMatch(/font-semibold text-ink">Nov</);
    expect(out).toMatch(/text-ink-3">Sep</);
  });

  it("puts the series side by side when it is grouped, each bar sharing the column, so no bar sits on another", () => {
    const out = chart("grouped");
    const nov = out.slice(out.indexOf('data-column="2026-11"'), out.indexOf('data-column="2026-12"'));

    expect(nov).not.toContain("flex-col-reverse");
    expect(nov.match(/chart-grow flex-1/g)).toHaveLength(2);
    expect([...nov.matchAll(/height:([\d.]+)%/g)].map((match) => Number(match[1]))).toEqual([40, 20]);
  });

  it("brings each column's bars in a little after the one before, through a custom property, and a legend names each series", () => {
    const out = chart("stacked");

    expect(out).toContain("--i:2");
    expect(out).toContain("Products");
    expect(out).toContain("Treatments");
    expect(out.match(/aria-hidden="true" class="size-2.5/g)).toHaveLength(2);
  });

  it("draws an empty chart without a bar and an axis of 0 to 1", () => {
    const out = chart("stacked", [{ key: "x", label: "Jan", values: [0, 0], words: "January: nothing" }]);

    expect(out).not.toContain("chart-grow");
    expect(out).toContain(">1<");
  });

  it("uses the dashboard's own colours only and no first-round token", () => {
    const out = chart("stacked");

    for (const old of ["espresso", "champagne", "ivory", "sand-", "#"]) expect(out).not.toContain(old);
  });
});

describe("RankedBars", () => {
  const rows = [
    { key: "a", name: "Hydra Facial", chip: <span>Treatment</span>, detail: "3 sold", amount: "Rs. 45,000", share: 1, fill: "bg-fern-2" },
    { key: "b", name: "Alpha Arbutin Serum", chip: <span>Product</span>, detail: "9 sold", amount: "Rs. 18,000", share: 0.4, fill: "bg-fern" },
    { key: "c", name: "SPF Cream", chip: <span>Product</span>, detail: "1 sold", amount: "Rs. 1,750", share: 0.01, fill: "bg-fern" },
  ];
  const out = renderToStaticMarkup(<RankedBars rows={rows} />);

  it("is an ordered list with each name, kind, quantity and amount as text, and the rank as decoration", () => {
    expect(out).toMatch(/^<ol/);
    expect(out.match(/<li/g)).toHaveLength(3);
    for (const text of ["Hydra Facial", "Treatment", "3 sold", "Rs. 45,000", "Alpha Arbutin Serum", "Rs. 18,000"]) expect(out).toContain(text);
    expect(out.match(/aria-hidden="true" class="w-4/g)).toHaveLength(3);
  });

  it("draws each bar as long as its share, never thinner than 2 percent so a small one is still seen", () => {
    expect(out).toContain("width:100%");
    expect(out).toContain("width:40%");
    expect(out).toContain("width:2%");
  });

  it("fills each bar with its own colour and grows them one after another", () => {
    expect(out).toContain("bg-fern-2");
    expect(out).toContain("chart-extend");
    expect(out).toContain("--i:2");
  });
});

describe("SegmentBar", () => {
  const segments = [
    { key: "placed", label: "Placed", count: 2, fill: "bg-amber", href: "/admin/orders?status=PLACED" },
    { key: "ready", label: "Ready", count: 0, fill: "bg-fern", href: "/admin/orders?status=READY" },
    { key: "done", label: "Completed", count: 6, fill: "bg-green", href: "/admin/orders?status=COMPLETED" },
  ];
  const out = renderToStaticMarkup(<SegmentBar label="8 orders" segments={segments} />);

  it("is an image with a label, cut into a segment as long as each count and none for a zero", () => {
    expect(out).toMatch(/role="img" aria-label="8 orders"/);
    expect(out.match(/chart-extend/g)).toHaveLength(2);
    expect(out).toContain("flex-grow:2");
    expect(out).toContain("flex-grow:6");
  });

  it("has a legend with every status's count, each a link to its orders", () => {
    expect(out).toContain('href="/admin/orders?status=PLACED"');
    expect(out).toContain('href="/admin/orders?status=READY"');
    expect(out).toContain(">6<");
    expect(out).toContain(">0<");
  });

  it("draws an empty bar when there are no orders", () => {
    const none = renderToStaticMarkup(<SegmentBar label="No orders" segments={segments.map((segment) => ({ ...segment, count: 0 }))} />);

    expect(none).not.toContain("chart-extend");
  });
});
