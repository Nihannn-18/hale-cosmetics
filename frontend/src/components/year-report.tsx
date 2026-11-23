"use client";

import { useState } from "react";

import { Dialog, dialogButton } from "@/components/ui/dialog";
import { FilterPill } from "@/components/ui/filter-pill";
import type { YearBar } from "@/lib/report";

// One year of the chart, ready to draw: its bars and the sentence under them.
export type YearView = { year: string; bars: YearBar[]; note: string };

const BAR_ROW = "grid grid-cols-[150px_minmax(0,1fr)_96px] items-center gap-3 text-[13px] @max-[560px]/page:grid-cols-[110px_minmax(0,1fr)_80px] @max-[560px]/page:gap-2 @max-[560px]/page:text-[12px]";

// The chart in the report dialog (Admin-v2-Materials): a pill for each year, then a row for each of its twelve months, the month's name, a bar as
// long as the month's spending against the biggest month of the year, and the amount in the mono face. The month still going on is amber and the
// months to come are empty. The lengths are a picture; the amounts are the API's own words. The board's "Total" for the year is not drawn: the API
// sends month totals only, and adding them up is the page's to leave alone (rule R7). The part without hooks, so its markup can be tested.
export function YearChartView({ years, chosen, onChoose }: { years: YearView[]; chosen: string; onChoose: (year: string) => void }) {
  const shown = years.find((view) => view.year === chosen) ?? years[0];

  return (
    <div>
      <div role="group" aria-label="Year" className="flex flex-wrap gap-2">
        {years.map((view) => (
          <FilterPill key={view.year} selected={view.year === shown.year} onClick={() => onChoose(view.year)}>
            {view.year}
          </FilterPill>
        ))}
      </div>
      <ul className="mt-4 grid gap-2.5">
        {shown.bars.map((bar) => (
          <li key={bar.month} className={BAR_ROW}>
            <span className="text-ink-2">{bar.name}</span>
            <span aria-hidden="true" className="block h-2 overflow-hidden rounded-pill bg-line-soft">
              <span className={bar.partial ? "block h-full rounded-pill bg-amber" : "block h-full rounded-pill bg-ink"} style={{ width: `${bar.percent}%` }} />
            </span>
            <span className={bar.future ? "text-right font-ref text-[12px] text-ink-off" : "text-right font-ref text-[12px] text-ink"}>{bar.amount}</span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[13px] leading-5 text-ink-3">{shown.note}</p>
    </div>
  );
}

// The button on the Reports tab and the dialog it opens.
export function YearReportButton({ years }: { years: YearView[] }) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(years[0]?.year ?? "");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="press inline-flex h-quiet items-center rounded-pill border border-ink bg-paper px-[18px] text-[14px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:bg-paper-2 focus-visible:focus-ring pointer-coarse:min-h-11"
      >
        Open the monthly report
      </button>
      <Dialog
        open={open}
        title="Raw material purchase expenditure"
        icon="ledger"
        width={620}
        lead={<p className="mt-[7px] text-[15px] leading-[23px] text-ink-2">Every purchase you recorded, totalled by the month of its date.</p>}
        onClose={() => setOpen(false)}
      >
        <div className="mt-[18px]">
          <YearChartView years={years} chosen={chosen} onChoose={setChosen} />
        </div>
        <div className="mt-6 flex justify-end">
          <button type="button" onClick={() => setOpen(false)} className={dialogButton("quiet")}>
            Close
          </button>
        </div>
      </Dialog>
    </>
  );
}
