import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BestSellersCard, CardUnavailable, MoneyFigures, PurchasesCard, SalesByMonthCard } from "@/components/overview-money";
import { aYearOfSales, someBestSellers } from "@/lib/overview-data-fixtures";
import type { YearReport } from "@/lib/report";

const CURRENT = "2026-11";

describe("MoneyFigures", () => {
  const figures = (overrides: { outstanding?: string | null; unpaidCount?: number | null } = {}) =>
    renderToStaticMarkup(<MoneyFigures sales={aYearOfSales()} outstanding={overrides.outstanding === undefined ? "24400.00" : overrides.outstanding} unpaidCount={overrides.unpaidCount === undefined ? 3 : overrides.unpaidCount} />);

  it("shows this month's sales in the API's own text, with the month named", () => {
    const out = figures();

    expect(out).toContain("Sales in November 2026");
    expect(out).toContain("Rs. 19,500");
  });

  it("says how this month compares with last, in words and with an arrow, in fern for up", () => {
    const out = figures();

    expect(out).toContain("Up 86% on last month");
    expect(out).toMatch(/text-fern[^>]*><svg[\s\S]*?M12 19V5m0 0-6 6m6-6 6 6/);
  });

  it("says down in clay with a down arrow, and draws no arrow when the month is the same or new", () => {
    const sales = aYearOfSales();
    sales.thisMonth = { ...sales.thisMonth, total: "5000.00" };
    const down = renderToStaticMarkup(<MoneyFigures sales={sales} outstanding="0.00" unpaidCount={0} />);

    expect(down).toContain("Down 52% on last month");
    expect(down).toMatch(/text-clay[^>]*><svg[\s\S]*?M12 5v14m0 0-6-6m6 6 6-6/);

    sales.lastMonth = { ...sales.lastMonth, total: "0.00" };
    const fresh = renderToStaticMarkup(<MoneyFigures sales={sales} outstanding="0.00" unpaidCount={0} />);
    expect(fresh).toContain("Nothing sold last month");
    expect(fresh).not.toContain("<svg");
  });

  it("splits this month's sales into products and treatments, each with its amount and a bar in its own fern", () => {
    const out = figures();

    expect(out).toContain(">Products<");
    expect(out).toContain("Rs. 12,000");
    expect(out).toContain(">Treatments<");
    expect(out).toContain("Rs. 7,500");
    expect(out).toContain("flex-grow:12000");
    expect(out).toContain("flex-grow:7500");
    expect(out).toContain("bg-fern-2");
  });

  it("shows what has been received this month and last month's, and says the difference between a sale and a payment", () => {
    const out = figures();

    expect(out).toContain("Received this month");
    expect(out).toContain("Rs. 6,000");
    expect(out).toContain("Last month: Rs. 9,000.");
    expect(out).toContain("A sale counts when you invoice it, and money counts when you record the payment.");
  });

  it("shows what is still to collect with how many unpaid invoices, and a link to them", () => {
    const out = figures();

    expect(out).toContain("Still to collect");
    expect(out).toContain("Rs. 24,400");
    expect(out).toContain("3 unpaid invoices.");
    expect(out).toMatch(/<a[^>]*href="\/admin\/invoices\?status=UNPAID"[^>]*>See the unpaid invoices<\/a>/);
  });

  it("says one unpaid invoice in the singular, none as none, and that it could not load as that", () => {
    expect(figures({ unpaidCount: 1 })).toContain("1 unpaid invoice.");
    expect(figures({ unpaidCount: 0 })).toContain("No unpaid invoices.");
    const failed = figures({ outstanding: null, unpaidCount: null });

    expect(failed).toContain("We could not load the invoices.");
    expect(failed).toContain(">—<");
  });

  it("stacks into one column below 900 px of the page, three across above it", () => {
    const out = figures();

    expect(out).toContain("grid-cols-3");
    expect(out).toContain("@max-[900px]/page:grid-cols-1");
  });
});

describe("SalesByMonthCard", () => {
  const card = renderToStaticMarkup(<SalesByMonthCard sales={aYearOfSales()} current={CURRENT} />);

  it("is titled for the year, and says that sales are invoiced and not paid and are not profit", () => {
    expect(card).toContain(">Sales by month, 2026<");
    expect(card).toContain("Invoiced, not paid");
    expect(card).toContain("They are not profit, and a void invoice is not counted.");
  });

  it("draws twelve months, products and treatments stacked, the current month marked and December left empty", () => {
    expect(card.match(/data-column=/g)).toHaveLength(12);
    expect(card).toContain('data-column="2026-11" data-state="current"');
    expect(card).toContain('data-column="2026-12" data-state="future"');
    expect(card).toMatch(/chart-grow[^"]*bg-fern"/);
    expect(card).toMatch(/chart-grow[^"]*bg-fern-2"/);
  });

  it("says in words what each month sold, for the hover and for a screen reader", () => {
    expect(card).toContain('title="November 2026: sales Rs. 19,500 (products Rs. 12,000, treatments Rs. 7,500)"');
    expect(card).toContain("<th scope=\"row\">February 2026</th>");
    expect(card).toContain("<caption>Sales by month in 2026</caption>");
  });
});

describe("BestSellersCard", () => {
  it("ranks what sold best this month, naming the month, with each kind, quantity and amount", () => {
    const out = renderToStaticMarkup(<BestSellersCard best={someBestSellers()} />);

    expect(out).toContain(">Best sellers<");
    expect(out).toContain("November 2026");
    expect(out.indexOf("Hydra Facial")).toBeLessThan(out.indexOf("Alpha Arbutin Serum"));
    expect(out).toContain("Treatment");
    expect(out).toContain("Product");
    expect(out).toContain("9 sold");
    expect(out).toContain("Rs. 45,000");
  });

  it("draws the biggest as a full bar and the others in proportion, products in fern and treatments in the lighter fern", () => {
    const out = renderToStaticMarkup(<BestSellersCard best={someBestSellers()} />);

    expect(out).toContain("width:100%");
    expect(out).toContain("width:40%");
    const rows = out.split("<li").slice(1);
    const treatment = rows.find((row) => row.includes("Hydra Facial"))!;
    const product = rows.find((row) => row.includes("Alpha Arbutin Serum"))!;
    expect(treatment).toMatch(/chart-extend h-full rounded-pill bg-fern-2"/);
    expect(product).toMatch(/chart-extend h-full rounded-pill bg-fern"/);
  });

  it("says that nothing has been invoiced yet when there is nothing", () => {
    expect(renderToStaticMarkup(<BestSellersCard best={{ month: "2026-11", items: [] }} />)).toContain("Nothing has been invoiced this month yet.");
  });
});

describe("PurchasesCard", () => {
  const report: YearReport = {
    title: "Raw material purchase expenditure",
    months: ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map((mm, index) => ({
      month: `2026-${mm}`,
      total: index === 9 ? "9000.00" : index === 10 ? "4000.00" : "0.00",
      changeFromPrevious: "0.00",
    })),
  };
  const card = renderToStaticMarkup(<PurchasesCard report={report} current={CURRENT} />);

  it("is titled for what it is, purchases only and not what was used, and drawn in grey beside the sales in fern", () => {
    expect(card).toContain(">What you spent on raw materials<");
    expect(card).toContain("Purchases only, not what you used");
    expect(card).toMatch(/chart-grow[^"]*bg-ink-3"/);
    expect(card).not.toMatch(/chart-grow[^"]*bg-fern/);
  });

  it("draws the twelve months with the current one marked, in the API's own amounts, and links to the monthly report", () => {
    expect(card.match(/data-column=/g)).toHaveLength(12);
    expect(card).toContain('title="October: Rs. 9,000 bought"');
    expect(card).toMatch(/<a[^>]*href="\/admin\/materials\?tab=reports"[^>]*>Open the monthly report<\/a>/);
  });
});

describe("CardUnavailable and the rules", () => {
  it("says which card could not be loaded and what it needed", () => {
    const out = renderToStaticMarkup(<CardUnavailable title="Best sellers" what="the best sellers" />);

    expect(out).toContain(">Best sellers<");
    expect(out).toContain("We could not load the best sellers.");
  });

  it("shows no profit, margin, cost of goods, usage or net figure anywhere, in any of the cards", () => {
    const all = [
      renderToStaticMarkup(<MoneyFigures sales={aYearOfSales()} outstanding="1.00" unpaidCount={1} />),
      renderToStaticMarkup(<SalesByMonthCard sales={aYearOfSales()} current={CURRENT} />),
      renderToStaticMarkup(<BestSellersCard best={someBestSellers()} />),
    ].join(" ").replace(/They are not profit,/g, "").toLowerCase();

    for (const word of ["profit", "margin", "cost of goods", "usage", "gross", " net "]) expect(all).not.toContain(word);
  });
});
