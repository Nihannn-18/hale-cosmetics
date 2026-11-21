import Link from "next/link";

import { formatPrice } from "@/lib/money";
import { changeTone, formatChange, monthName, reportHref, type MonthPill, type PurchaseReport } from "@/lib/report";

const PILL = "inline-flex min-h-[36px] items-center rounded-[3px] border px-[14px] text-[12px] transition-colors duration-(--motion-micro) ease-hale";
const ROW = "grid grid-cols-[1.6fr_1fr_1fr_1fr] items-center gap-[14px] px-[18px]";
const TONE = { rise: "text-clay-700", fall: "text-forest-700", none: "text-espresso-900/68" } as const;

// The Monthly report tab, as the design draws it: the title, a pill for each month and a table of what was spent on each material
// this month against last month, with the change and a total row. Every figure is the API's own, formatted and never added up
// here (rule R7), and the report is purchases only: no usage, cost of goods, sales or profit (rules R5 and R6), which is why it
// says so under its title. `current` is this month, whose address has no month in it.
export function PurchaseReportView({ report, months, current }: { report: PurchaseReport; months: MonthPill[]; current: string }) {
  const previous = monthName(report.previousMonth);
  const month = monthName(report.month);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-[18px]">
        <div>
          <h2 className="font-display text-[30px] font-light">{report.title}</h2>
          <p className="mt-[6px] text-[13px] text-espresso-900/68">Spend on materials only. No profit or cost-of-goods figures are shown anywhere.</p>
        </div>
        <nav aria-label="Report month" className="flex flex-wrap items-center gap-2">
          {months.map((pill) => (
            <Link
              key={pill.month}
              href={reportHref(pill.month, current)}
              aria-current={pill.chosen ? "page" : undefined}
              className={`${PILL} ${pill.chosen ? "border-espresso-900 bg-espresso-900 text-ivory" : "border-espresso-900/20 hover:border-espresso-900/50"}`}
            >
              {pill.label}
            </Link>
          ))}
        </nav>
      </div>

      {report.lines.length === 0 ? (
        <p className="mt-6 text-[14px] text-espresso-900/68">{`No raw materials were bought in ${previous} or ${month}.`}</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-md border border-hairline">
          <div className="min-w-[560px]">
            <div className={`${ROW} border-b border-hairline py-3 text-[10px] uppercase tracking-[0.14em] text-espresso-900/68`}>
              <div>Material</div>
              <div className="text-right">{previous}</div>
              <div className="text-right">{month}</div>
              <div className="text-right">Change</div>
            </div>
            {report.lines.map((line) => (
              <div key={line.materialId} className={`${ROW} border-b border-espresso-900/8 py-[15px] text-[14px]`}>
                <div className="min-w-0">{line.material}</div>
                <div className="text-right text-espresso-900/68">{formatPrice(line.previousTotalCost)}</div>
                <div className="text-right">{formatPrice(line.totalCost)}</div>
                <div className={`text-right ${TONE[changeTone(line.change)]}`}>{formatChange(line.change)}</div>
              </div>
            ))}
            <div className={`${ROW} bg-sand-50 py-4 text-[15px]`}>
              <div>Total spend</div>
              <div className="text-right text-espresso-900/68">{formatPrice(report.previousTotal)}</div>
              <div className="text-right">{formatPrice(report.total)}</div>
              <div className={`text-right ${TONE[changeTone(report.change)]}`}>{formatChange(report.change)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
