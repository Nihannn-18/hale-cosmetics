import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ReportsPanel } from "@/components/reports-panel";
import type { YearView } from "@/components/year-report";
import { aReport } from "@/lib/inventory-fixtures";
import { reportMonths, yearBars, yearNote } from "@/lib/report";

const years: YearView[] = [
  { year: "2026", bars: yearBars([{ month: "2026-11", total: "113800.00", changeFromPrevious: "3300.00" }], "2026-11"), note: yearNote("2026", "2026-11") },
  { year: "2025", bars: [], note: yearNote("2025", "2026-11") },
];

type Props = Parameters<typeof ReportsPanel>[0];
const panel = (overrides: Partial<Props> = {}) =>
  renderToStaticMarkup(<ReportsPanel years={years} report={aReport()} months={reportMonths("2026-11", "2026-11")} current="2026-11" {...overrides} />);

// The Reports tab (Admin-v2-Materials): the card and its button, and under it the by-material table kept from the first round.
describe("ReportsPanel, the card", () => {
  it("is titled what the report is and says it is purchases only, not what was used (rule R5), in the board's words", () => {
    const html = panel();

    expect(html).toContain(">Raw material purchase expenditure<");
    expect(html).toContain("What you spent on materials, month by month. Purchases only — not what you used.");
  });

  it("has Open the monthly report, a white pill with an ink line", () => {
    expect(panel()).toMatch(/<button [^>]*class="[^"]*border border-ink bg-paper[^"]*"[^>]*>Open the monthly report<\/button>/);
  });

  it("keeps the year chart's dialog closed until the button is pressed", () => {
    const html = panel();

    expect(html).toContain("<dialog");
    expect(html).not.toContain("<dialog open");
  });

  it("says nothing of profit or cost of goods anywhere (rule R6)", () => {
    const html = panel().toLowerCase();

    expect(html).not.toContain("profit");
    expect(html).not.toContain("cost of goods");
    expect(html).not.toContain("cost-of-goods");
  });
});

describe("ReportsPanel, by material", () => {
  it("has a pill for each month, the chosen one marked, each a link to the report of that month", () => {
    const html = panel();

    expect(html).toContain('aria-label="Report month"');
    expect(html).toMatch(/<a [^>]*href="\/admin\/materials\?tab=reports"[^>]*>November</);
    expect(html).toMatch(/<a [^>]*href="\/admin\/materials\?tab=reports&amp;month=2026-10"[^>]*>October</);
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="true"[^>]*>November</);
  });

  it("has the columns Material, the month before, the month and Change, with the months named", () => {
    const html = panel();
    const headings = ["Material", "October", "November", "Change"].map((heading) => html.indexOf(`>${heading}</th>`));

    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
  });

  it("shows the API's figures for each material, formatted and never added up here (rule R7)", () => {
    const html = panel();

    expect(html).toContain(">Rs. 52,500<");
    expect(html).toContain(">Rs. 42,000<");
    expect(html).toContain(">Rs. 32,500<");
    expect(html).toContain(">Rs. 28,800<");
    expect(html).toContain(">Rs. 36,000<");
  });

  it("writes each change with a real sign: more spent in clay, less in green, no change in grey", () => {
    const html = panel();

    expect(html).toMatch(/text-clay">\+ Rs\. 10,500</);
    expect(html).toMatch(/text-green">− Rs\. 7,200</);
    expect(html).toMatch(/text-ink-3">No change</);
  });

  it("ends with the total spend row, the API's own totals", () => {
    const html = panel();

    expect(html).toMatch(/<tfoot[^>]*>[\s\S]*Total spend[\s\S]*Rs\. 110,500[\s\S]*Rs\. 113,800[\s\S]*\+ Rs\. 3,300/);
    expect(html).not.toContain("Rs. 224,300");
  });

  it("says nothing was bought in the two months, with no table, when there are no lines", () => {
    const html = panel({ report: aReport({ lines: [], total: "0.00", previousTotal: "0.00", change: "0.00" }) });

    expect(html).toContain("No raw materials were bought in October or November.");
    expect(html).not.toContain("<table");
  });

  it("links to the purchases", () => {
    expect(panel()).toMatch(/<a [^>]*href="\/admin\/materials\?tab=purchases"[^>]*>See the purchases<\/a>/);
  });
});
