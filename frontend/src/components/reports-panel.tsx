import Link from "next/link";

import { AdminCard } from "@/components/admin-card";
import { YearReportButton, type YearView } from "@/components/year-report";
import { FilterPill } from "@/components/ui/filter-pill";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { formatPrice } from "@/lib/money";
import { changeTone, formatChange, monthName, reportHref, type MonthPill, type PurchaseReport } from "@/lib/report";

const TONE = { rise: "text-clay", fall: "text-green", none: "text-ink-3" } as const;

// The Reports tab (Admin-v2-Materials): a card that says what the report is, in the board's words ("Purchases only — not what you used": rule R5),
// and Open the monthly report, which draws the year's months in a dialog. Under it, kept from the first round at the owner's choice, what was
// spent on each material this month against last month: a pill for each month, the change (more spent is clay, less is green) and a total row.
// Every figure is the API's own, formatted and never added up here (rule R7), and no profit or cost-of-goods figure exists anywhere (R6).
// `current` is this month, whose address has no month in it.
export function ReportsPanel({ years, report, months, current }: { years: YearView[]; report: PurchaseReport; months: MonthPill[]; current: string }) {
  const previous = monthName(report.previousMonth);
  const month = monthName(report.month);

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-card border border-line-1 bg-paper p-[22px]">
        <div className="flex flex-wrap items-start justify-between gap-3.5">
          <div>
            <h2 className="text-[17px] font-semibold">Raw material purchase expenditure</h2>
            <p className="mt-[5px] text-[14px] text-ink-3">What you spent on materials, month by month. Purchases only — not what you used.</p>
          </div>
          <YearReportButton years={years} />
        </div>
      </section>

      <AdminCard
        title="By material"
        action={
          <nav aria-label="Report month" className="flex flex-wrap items-center justify-end gap-2">
            {months.map((pill) => (
              <FilterPill key={pill.month} href={reportHref(pill.month, current)} selected={pill.chosen}>
                {pill.label}
              </FilterPill>
            ))}
          </nav>
        }
      >
        {report.lines.length === 0 ? (
          <div className="px-[18px] py-8 text-center text-[14px] text-ink-3">{`No raw materials were bought in ${previous} or ${month}.`}</div>
        ) : (
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Material</Th>
                <Th className="text-right">{previous}</Th>
                <Th className="text-right">{month}</Th>
                <Th className="text-right">Change</Th>
              </tr>
            </THead>
            <TBody>
              {report.lines.map((line) => (
                <Tr key={line.materialId}>
                  <Td className="font-medium">{line.material}</Td>
                  <Td className="whitespace-nowrap text-right text-ink-3">{formatPrice(line.previousTotalCost)}</Td>
                  <Td className="whitespace-nowrap text-right">{formatPrice(line.totalCost)}</Td>
                  <Td className={`whitespace-nowrap text-right ${TONE[changeTone(line.change)]}`}>{formatChange(line.change)}</Td>
                </Tr>
              ))}
            </TBody>
            <tfoot className="@max-[900px]/page:block">
              <tr className="border-t border-line-1 bg-paper-3 font-semibold @max-[900px]/page:flex @max-[900px]/page:flex-wrap @max-[900px]/page:justify-between @max-[900px]/page:gap-x-4 @max-[900px]/page:px-3.5 @max-[900px]/page:py-3">
                <td className="px-4 py-3.5 first:pl-7 @max-[900px]/page:basis-full @max-[900px]/page:p-0 @max-[900px]/page:first:pl-0">Total spend</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right text-ink-3 @max-[900px]/page:p-0">{formatPrice(report.previousTotal)}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-right @max-[900px]/page:p-0">{formatPrice(report.total)}</td>
                <td className={`whitespace-nowrap px-4 py-3.5 text-right last:pr-7 @max-[900px]/page:p-0 @max-[900px]/page:last:pr-0 ${TONE[changeTone(report.change)]}`}>{formatChange(report.change)}</td>
              </tr>
            </tfoot>
          </Table>
        )}
      </AdminCard>
      <p className="text-[13px] leading-5 text-ink-3">
        Every figure is what you recorded when you bought.{" "}
        <Link href="/admin/materials?tab=purchases" className="link-draw text-ink-2 focus-visible:focus-ring">
          See the purchases
        </Link>
      </p>
    </div>
  );
}
