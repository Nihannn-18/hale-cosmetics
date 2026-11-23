import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { YearChartView, type YearView } from "@/components/year-report";
import { yearBars, yearNote } from "@/lib/report";
import { findAll } from "@/lib/test-tree";

const month = (monthText: string, total: string) => ({ month: monthText, total, changeFromPrevious: "0.00" });
const THIS_YEAR = [month("2026-10", "100000.00"), month("2026-11", "50000.00"), month("2026-12", "20000.00")];
const LAST_YEAR = [month("2025-01", "74200.00"), month("2025-02", "0.00")];

const years: YearView[] = [
  { year: "2026", bars: yearBars(THIS_YEAR, "2026-12"), note: yearNote("2026", "2026-12") },
  { year: "2025", bars: yearBars(LAST_YEAR, "2026-12"), note: yearNote("2025", "2026-12") },
];

const chart = (chosen = "2026") => renderToStaticMarkup(<YearChartView years={years} chosen={chosen} onChoose={() => {}} />);

// The year chart in the report dialog (Admin-v2-Materials).
describe("YearChartView", () => {
  it("has a pill for each year, the chosen one marked, and only that one", () => {
    const html = chart();

    expect(html).toContain('role="group" aria-label="Year"');
    expect(html).toMatch(/<button [^>]*>2026<\/button>/);
    expect(html).toMatch(/<button [^>]*>2025<\/button>/);
    expect(chart("2025")).toMatch(/<button [^>]*class="[^"]*border-ink bg-ink[^"]*"[^>]*>2025</);
    expect(chart("2025")).not.toMatch(/border-ink bg-ink[^>]*>2026</);
  });

  it("falls back to the first year for one it does not have", () => {
    expect(chart("1999")).toContain("October");
  });

  it("draws a row for each month of the chosen year: its name, a bar and the amount in the mono face", () => {
    const html = chart();

    for (const name of ["October", "November", "December"]) expect(html, name).toContain(`>${name}</span>`);
    expect(html).toContain("Rs. 100,000");
    expect(html).toContain("Rs. 50,000");
    expect(html).toContain("Rs. 20,000");
    expect(html.match(/font-ref text-\[12px\] text-ink">/g)).toHaveLength(3);
    expect(html).not.toContain("Rs. 74,200");
  });

  it("makes each bar as long as its month against the biggest, the month still going on amber and the others ink", () => {
    const html = chart();

    expect(html).toContain("width:100%");
    expect(html).toContain("width:50%");
    expect(html).toContain("width:20%");
    expect(html.match(/block h-full rounded-pill bg-ink/g)).toHaveLength(2);
    expect(html.match(/block h-full rounded-pill bg-amber/g)).toHaveLength(1);
  });

  it("hides the bars from a screen reader, the amounts being the same words", () => {
    expect(chart().match(/<span aria-hidden="true" class="block h-2 overflow-hidden rounded-pill bg-line-soft">/g)).toHaveLength(3);
  });

  it("lays each row out in three columns that narrow with the page", () => {
    const html = chart();

    expect(html).toContain("grid-cols-[150px_minmax(0,1fr)_96px]");
    expect(html).toContain("@max-[560px]/page:grid-cols-[110px_minmax(0,1fr)_80px]");
  });

  it("says, for this year, that the month going on is part way through, and for another year only that nothing is estimated", () => {
    expect(chart()).toContain("December is part way through, which is why its bar is short.");
    expect(chart("2025")).not.toContain("part way through");
    expect(chart("2025")).toContain("Every figure here comes from the purchases you recorded; nothing is estimated.");
  });

  it("draws no total for the year: the API sends month totals only, and the page adds nothing up", () => {
    const html = chart();

    expect(html).not.toContain("Total");
    expect(html).not.toContain("170,000");
  });

  it("draws the months to come with a dash, quietly", () => {
    const early: YearView = { year: "2026", bars: yearBars([month("2026-11", "100.00"), month("2026-12", "0.00")], "2026-11"), note: "" };
    const html = renderToStaticMarkup(<YearChartView years={[early]} chosen="2026" onChoose={() => {}} />);

    expect(html).toMatch(/text-right font-ref text-\[12px\] text-ink-off">—</);
  });

  it("chooses a year when its pill is pressed", () => {
    const onChoose = vi.fn();
    const tree = YearChartView({ years, chosen: "2026", onChoose });
    const pill = findAll(tree, (element) => element.props.children === "2025" && typeof element.props.onClick === "function")[0];

    (pill.props.onClick as () => void)();
    expect(onChoose).toHaveBeenCalledWith("2025");
  });
});
