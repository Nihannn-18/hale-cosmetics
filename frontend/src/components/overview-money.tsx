import Link from "next/link";

import { AdminCard as Card } from "@/components/admin-card";
import { ColumnChart, RankedBars, type Column } from "@/components/charts";
import { Chip } from "@/components/ui/status-chip";
import { invoicesHref } from "@/lib/invoices";
import { formatPrice } from "@/lib/money";
import { changeBetween, changeWords, geometry, monthLong, monthShort, type BestSellers, type Sales } from "@/lib/overview-data";
import { monthName, type YearReport } from "@/lib/report";

// The Overview's money (decided with the developer on 2026-11-23): this month's sales, what has been received and what is still to collect;
// sales month by month for the year; what sold best; what she spent on raw materials. A sale is a live invoice (rule R4: an invoice is not a
// payment, so received is its own figure), split into products and treatments, and there is no profit figure anywhere (rules R5 and R6):
// the spending chart is titled for what it is, purchases, and is drawn in grey beside the sales in fern so the two are never read as a
// difference. Every amount is the API's own text (rule R7); the charts' heights are only geometry.

const UNAVAILABLE = "text-center text-[14px] text-ink-3 px-[18px] py-7";

export function CardUnavailable({ title, what }: { title: string; what: string }) {
  return (
    <Card title={title}>
      <p className={UNAVAILABLE}>We could not load {what}.</p>
    </Card>
  );
}

function Figure({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="rounded-card border border-line-1 bg-paper px-5 py-[18px]">
      <div className="text-[13px] font-semibold text-ink-3">{label}</div>
      <div className="mt-2 text-[30px] font-light leading-9 tracking-[-0.02em] text-ink">{value}</div>
      {children}
    </div>
  );
}

// An arrow that shows which way the month went, drawn beside the words that say it (never alone).
function Arrow({ kind }: { kind: "up" | "down" | "same" | "new" | "none" }) {
  if (kind === "none" || kind === "same" || kind === "new") return null;
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === "up" ? <path d="M12 19V5m0 0-6 6m6-6 6 6" /> : <path d="M12 5v14m0 0-6-6m6 6 6-6" />}
    </svg>
  );
}

// Sales this month, what has been received, and what is still to collect.
export function MoneyFigures({ sales, outstanding, unpaidCount }: { sales: Sales; outstanding: string | null; unpaidCount: number | null }) {
  const change = changeBetween(sales.thisMonth.total, sales.lastMonth.total);
  const products = geometry(sales.thisMonth.products);
  const treatments = geometry(sales.thisMonth.treatments);
  const both = products + treatments;
  const tone = change.kind === "up" ? "text-fern" : change.kind === "down" ? "text-clay" : "text-ink-3";

  return (
    <div className="grid grid-cols-3 gap-5 @max-[900px]/page:grid-cols-1">
      <Figure label={`Sales in ${monthLong(sales.thisMonth.month)}`} value={formatPrice(sales.thisMonth.total)}>
        <div className={`mt-1.5 inline-flex items-center gap-1.5 text-[13px] font-medium ${tone}`}>
          <Arrow kind={change.kind} />
          {changeWords(change)}
        </div>
        <div aria-hidden="true" className="mt-4 flex h-2 gap-0.5 overflow-hidden rounded-pill bg-paper-3">
          {both > 0 ? (
            <>
              <div className="chart-extend h-full rounded-l-pill bg-fern" style={{ flexGrow: products, flexBasis: 0 }} />
              <div className="chart-extend h-full rounded-r-pill bg-fern-2" style={{ flexGrow: treatments, flexBasis: 0 }} />
            </>
          ) : null}
        </div>
        <dl className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2.5 rounded-[3px] bg-fern" />
            <dt className="text-ink-3">Products</dt>
            <dd className="font-medium text-ink">{formatPrice(sales.thisMonth.products)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2.5 rounded-[3px] bg-fern-2" />
            <dt className="text-ink-3">Treatments</dt>
            <dd className="font-medium text-ink">{formatPrice(sales.thisMonth.treatments)}</dd>
          </div>
        </dl>
      </Figure>

      <Figure label="Received this month" value={formatPrice(sales.thisMonth.received)}>
        <p className="mt-1.5 text-[13px] text-ink-3">Payments you recorded. Last month: {formatPrice(sales.lastMonth.received)}.</p>
        <p className="mt-4 text-[13px] leading-[19px] text-ink-3">A sale counts when you invoice it, and money counts when you record the payment.</p>
      </Figure>

      <Figure label="Still to collect" value={outstanding === null ? "—" : formatPrice(outstanding)}>
        <p className="mt-1.5 text-[13px] text-ink-3">
          {unpaidCount === null ? "We could not load the invoices." : unpaidCount === 0 ? "No unpaid invoices." : `${unpaidCount} unpaid invoice${unpaidCount === 1 ? "" : "s"}.`}
        </p>
        <Link
          href={invoicesHref({ status: "UNPAID" })}
          className="link-draw mt-4 inline-flex items-center text-[14px] font-medium text-fern focus-visible:focus-ring pointer-coarse:min-h-11"
        >
          See the unpaid invoices
        </Link>
      </Figure>
    </div>
  );
}

// Sales month by month for a year, products and treatments stacked. `current` is the current Colombo month ("2026-11").
export function SalesByMonthCard({ sales, current }: { sales: Sales; current: string }) {
  const columns: Column[] = sales.months.map((month) => ({
    key: month.month,
    label: monthShort(month.month),
    values: [geometry(month.products), geometry(month.treatments)],
    words: `${monthLong(month.month)}: sales ${formatPrice(month.total)} (products ${formatPrice(month.products)}, treatments ${formatPrice(month.treatments)})`,
    state: month.month === current ? "current" : month.month > current ? "future" : undefined,
  }));

  return (
    <Card title={`Sales by month, ${sales.year}`} note="Invoiced, not paid">
      <div className="px-[18px] py-4">
        <ColumnChart
          label={`Sales by month in ${sales.year}, products and treatments`}
          mode="stacked"
          series={[
            { key: "products", label: "Products", swatch: "bg-fern" },
            { key: "treatments", label: "Treatments", swatch: "bg-fern-2" },
          ]}
          columns={columns}
          table={{
            caption: `Sales by month in ${sales.year}`,
            heads: ["Month", "Products", "Treatments", "Total sales", "Received"],
            rows: sales.months.map((month) => [monthLong(month.month), formatPrice(month.products), formatPrice(month.treatments), formatPrice(month.total), formatPrice(month.received)]),
          }}
        />
        <p className="mt-3 text-[12px] leading-[18px] text-ink-3">
          Sales are the totals of your live invoices by the day they were raised. They are not profit, and a void invoice is not counted.
        </p>
      </div>
    </Card>
  );
}

// What sold best this month.
export function BestSellersCard({ best }: { best: BestSellers }) {
  const biggest = best.items.length > 0 ? geometry(best.items[0].amount) : 0;
  return (
    <Card title="Best sellers" note={monthLong(best.month)}>
      {best.items.length === 0 ? (
        <p className={UNAVAILABLE}>Nothing has been invoiced this month yet.</p>
      ) : (
        <RankedBars
          rows={best.items.map((item) => ({
            key: `${item.kind}-${item.name}`,
            name: item.name,
            chip: (
              <Chip tone="neutral" size="sm">
                {item.kind === "PRODUCT" ? "Product" : "Treatment"}
              </Chip>
            ),
            detail: `${item.quantity} sold`,
            amount: formatPrice(item.amount),
            share: biggest > 0 ? geometry(item.amount) / biggest : 0,
            fill: item.kind === "PRODUCT" ? "bg-fern" : "bg-fern-2",
          }))}
        />
      )}
    </Card>
  );
}

// What she spent on raw materials, month by month (the purchase report: purchases only, nothing about what was used, rule R5), in grey.
export function PurchasesCard({ report, current }: { report: YearReport; current: string }) {
  const columns: Column[] = report.months.map((entry) => ({
    key: entry.month,
    label: monthShort(entry.month),
    values: [geometry(entry.total)],
    words: `${monthName(entry.month)}: ${formatPrice(entry.total)} bought`,
    state: entry.month === current ? "current" : entry.month > current ? "future" : undefined,
  }));
  const year = report.months[0]?.month.slice(0, 4) ?? current.slice(0, 4);

  return (
    <Card title="What you spent on raw materials" note="Purchases only, not what you used">
      <div className="px-[18px] py-4">
        <ColumnChart
          label={`Raw material purchases by month in ${year}`}
          mode="stacked"
          series={[{ key: "purchases", label: "Bought", swatch: "bg-ink-3" }]}
          columns={columns}
          table={{
            caption: `Raw material purchases by month in ${year}`,
            heads: ["Month", "Bought"],
            rows: report.months.map((entry) => [monthName(entry.month), formatPrice(entry.total)]),
          }}
        />
        <Link href="/admin/materials?tab=reports" className="link-draw mt-3 inline-flex items-center text-[14px] font-medium text-fern focus-visible:focus-ring pointer-coarse:min-h-11">
          Open the monthly report
        </Link>
      </div>
    </Card>
  );
}
