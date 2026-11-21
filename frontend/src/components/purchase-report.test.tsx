import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PurchaseReportView } from "@/components/purchase-report";
import { aReport, aReportLine } from "@/lib/inventory-fixtures";
import { reportMonths } from "@/lib/report";

const MONTHS = reportMonths("2026-11", "2026-11");
const view = (overrides: Partial<Parameters<typeof PurchaseReportView>[0]> = {}) =>
  renderToStaticMarkup(<PurchaseReportView report={aReport()} months={MONTHS} current="2026-11" {...overrides} />);

// The Monthly report tab: the design's "Raw material purchase expenditure" with a pill for each month and a table of this month
// against last month, ending in a total row.
describe("PurchaseReportView, the heading", () => {
  it("is titled as raw material purchase expenditure, from the API's title, with the design's line under it", () => {
    const html = view();

    expect(html).toMatch(/<h2[^>]*>Raw material purchase expenditure<\/h2>/);
    expect(html).toContain("Spend on materials only. No profit or cost-of-goods figures are shown anywhere.");
  });

  it("shows the title the API sent", () => {
    expect(view({ report: aReport({ title: "Another title" }) })).toMatch(/<h2[^>]*>Another title<\/h2>/);
  });

  it("has a pill for each month, the chosen one dark and the current page", () => {
    const html = view();

    expect(html).toMatch(/<a [^>]*href="\/admin\/materials\?tab=report&amp;month=2026-09"[^>]*>September<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/materials\?tab=report&amp;month=2026-10"[^>]*>October<\/a>/);
    expect(html).toMatch(/<a [^>]*href="\/admin\/materials\?tab=report"[^>]*>November<\/a>/);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page"[^>]*bg-espresso-900[^>]*>November</);
    expect(html).toMatch(/border-espresso-900\/20[^>]*>September</);
  });

  it("marks another chosen month, and leaves the current month's pill outlined", () => {
    const html = view({ months: reportMonths("2026-11", "2026-10") });

    expect(html).toMatch(/aria-current="page"[^>]*bg-espresso-900[^>]*>October</);
    expect(html).not.toMatch(/aria-current="page"[^>]*>November</);
  });

  it("is a labelled navigation, and its pills are the design's 36px high", () => {
    const html = view();

    expect(html).toContain('aria-label="Report month"');
    expect(html).toContain("min-h-[36px]");
  });
});

describe("PurchaseReportView, the table", () => {
  it("has the design's columns, with the two months named", () => {
    const html = view();

    // The pills above the table are named October and November too, so look from the header row on.
    const from = html.indexOf(">Material<");
    const headings = ["Material", "October", "November", "Change"].map((heading) => html.indexOf(`>${heading}<`, from));
    expect(headings.every((position) => position > -1)).toBe(true);
    expect([...headings].sort((a, b) => a - b)).toEqual(headings);
    expect(html).toContain("grid-cols-[1.6fr_1fr_1fr_1fr]");
  });

  it("names the months of the report, not of the pills", () => {
    const html = view({ report: aReport({ month: "2027-01", previousMonth: "2026-12" }) });

    expect(html).toContain(">December<");
    expect(html).toContain(">January<");
  });

  it("shows each material's spend last month and this month, and the change, as the design does", () => {
    const html = view();

    expect(html).toContain(">Alpha arbutin powder<");
    expect(html).toContain(">Rs. 42,000<");
    expect(html).toContain(">Rs. 52,500<");
    expect(html).toContain(">+ Rs. 10,500<");
    expect(html).toContain(">Shea butter, raw<");
    expect(html).toContain(">Rs. 36,000<");
    expect(html).toContain(">Rs. 28,800<");
    expect(html).toContain(">− Rs. 7,200<");
  });

  it("says No change for a material that cost the same", () => {
    const html = view();

    expect(html).toMatch(/text-espresso-900\/68[^>]*>No change</);
    expect(html.match(/>Rs\. 32,500</g)).toHaveLength(2);
  });

  it("draws a rise in clay, a fall in forest green and no change quietly, as the design does", () => {
    const html = view({ report: aReport({ lines: [aReportLine()], total: "52500.00", previousTotal: "42000.00", change: "10500.00" }) });

    expect(html).toMatch(/text-clay-700[^>]*>\+ Rs\. 10,500</);
    const fall = view({ report: aReport({ lines: [aReportLine({ change: "-7200.00" })] }) });
    expect(fall).toMatch(/text-forest-700[^>]*>− Rs\. 7,200</);
  });

  it("keeps the cents when there are any", () => {
    const html = view({ report: aReport({ lines: [aReportLine({ totalCost: "100.50", previousTotalCost: "50.00", change: "50.50" })] }) });

    expect(html).toContain(">Rs. 100.50<");
    expect(html).toContain(">+ Rs. 50.50<");
  });

  it("lists the materials in the order the API sent them", () => {
    const html = view({ report: aReport({ lines: [aReportLine({ materialId: 2, material: "Second" }), aReportLine({ materialId: 1, material: "First" })] }) });

    expect(html.indexOf("Second")).toBeLessThan(html.indexOf("First"));
  });

  it("scrolls sideways inside its box on a narrow screen", () => {
    const html = view();

    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("min-w-[560px]");
  });
});

describe("PurchaseReportView, the total row", () => {
  it("is the API's total spend, last month, this month and change, on the sand background", () => {
    const html = view();

    expect(html).toContain(">Total spend<");
    expect(html).toContain(">Rs. 110,500<");
    expect(html).toContain(">Rs. 113,800<");
    expect(html).toContain(">+ Rs. 3,300<");
    expect(html).toMatch(/bg-sand-50[^>]*>(<div[^>]*>Total spend)/);
  });

  it("shows the API's total and does not add the lines up itself (rule R7)", () => {
    const html = view({ report: aReport({ total: "999.00", previousTotal: "111.00", change: "888.00" }) });

    expect(html).toContain(">Rs. 999<");
    expect(html).toContain(">Rs. 111<");
    expect(html).toContain(">+ Rs. 888<");
  });

  it("colours the total's change like a line's", () => {
    const html = view({ report: aReport({ total: "100.00", previousTotal: "300.00", change: "-200.00" }) });

    expect(html).toMatch(/text-forest-700[^>]*>− Rs\. 200</);
  });
});

describe("PurchaseReportView, a month with no purchases", () => {
  const empty = () => view({ report: aReport({ lines: [], total: "0.00", previousTotal: "0.00", change: "0.00" }) });

  it("says so, in words, with the month's name, and draws no table", () => {
    const html = empty();

    expect(html).toContain("No raw materials were bought in October or November.");
    expect(html).not.toContain("Total spend");
    expect(html).not.toContain("grid-cols-[1.6fr_1fr_1fr_1fr]");
  });

  it("still shows the heading and the month pills", () => {
    const html = empty();

    expect(html).toContain("Raw material purchase expenditure");
    expect(html).toContain(">September<");
  });
});

// Rules R5 and R6: the report is purchases only and shows no profit, margin, sales or usage.
describe("PurchaseReportView, rules R5 and R6", () => {
  it("shows no profit, margin, revenue, sales, usage or cost-of-goods figure anywhere but the design's own sentence saying so", () => {
    const html = view().replace("Spend on materials only. No profit or cost-of-goods figures are shown anywhere.", "");
    const text = html.replace(/<[^>]*>/g, " ");

    expect(text).not.toMatch(/profit|margin|revenue|sales|income|usage|used|consum|cogs|cost of goods|cost-of-goods|gross|net/i);
  });

  it("does not show the quantity bought, so nothing reads as consumption", () => {
    expect(view()).not.toContain("1,250");
    expect(view()).not.toContain("1250");
  });
});
