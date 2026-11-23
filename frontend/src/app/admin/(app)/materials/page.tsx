import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminLoadError } from "@/components/admin-load-error";
import { MaterialList } from "@/components/material-list";
import { MovementList } from "@/components/movement-list";
import { OrderPager } from "@/components/order-history";
import { PurchaseList } from "@/components/purchase-list";
import { ReportsPanel } from "@/components/reports-panel";
import { StockTabs } from "@/components/stock-tabs";
import { StockWorkspace } from "@/components/stock-workspace";
import { SupplierList } from "@/components/supplier-list";
import { loadAdminMaterials, loadAdminMovements, loadAdminPurchases, loadAdminReport, loadAdminSuppliers, loadAdminYear } from "@/lib/admin-load";
import { parseStockTab, stockHref } from "@/lib/inventory";
import { pagerFor, parsePage } from "@/lib/my-orders";
import { currentMonth, parsePurchaseMonth, parseReportMonth, reportMonths, reportYears, yearBars, yearNote } from "@/lib/report";

export const metadata: Metadata = { title: "Raw materials" };

// The owner's raw materials (Admin-v2-Materials): what is in hand (Materials), what was bought (Purchases), who from (Suppliers), every change to
// what is in hand (Stock movements) and what was spent each month (Reports). The tab is ?tab= in the address; the purchases and the movements have
// pages (?page=), the purchases a month (?month=2026-11 or all) and the reports a month for the by-material table (?month=). The materials and
// suppliers are loaded for every tab, because the buttons choose from them. An address made before the board (?tab=low-stock, ?tab=report) still lands
// on the tab that took its place.
export default async function RawMaterialsPage({ searchParams }: PageProps<"/admin/materials">) {
  const params = await searchParams;
  const tab = parseStockTab(params.tab);
  const page = parsePage(params.page);
  const current = currentMonth(new Date());
  const purchaseMonth = parsePurchaseMonth(params.month, current);
  const reportMonth = parseReportMonth(params.month, current);
  const years = reportYears(current);

  const [materials, suppliers, movements, purchases, monthTotal, report, yearReports] = await Promise.all([
    loadAdminMaterials(),
    loadAdminSuppliers(),
    tab === "movements" ? loadAdminMovements(page) : null,
    tab === "purchases" ? loadAdminPurchases(purchaseMonth === "all" ? undefined : purchaseMonth, page) : null,
    tab === "purchases" && purchaseMonth !== "all" ? loadAdminReport(purchaseMonth) : null,
    tab === "reports" ? loadAdminReport(reportMonth) : null,
    tab === "reports" ? Promise.all(years.map(loadAdminYear)) : null,
  ]);

  // A page number past the last one (an old bookmark) goes back to the first page of the same list.
  if (movements?.status === "ready" && movements.movements.length === 0 && page > 1) redirect(stockHref("movements"));
  if (purchases?.status === "ready" && purchases.purchases.length === 0 && page > 1) redirect(stockHref("purchases", { month: purchaseMonth }));

  const failed =
    materials.status !== "ready" ||
    suppliers.status !== "ready" ||
    (movements && movements.status !== "ready") ||
    (purchases && purchases.status !== "ready") ||
    (report && report.status !== "ready") ||
    (yearReports && yearReports.some((year) => year.status !== "ready"));
  if (failed || materials.status !== "ready" || suppliers.status !== "ready") return <AdminLoadError title="We could not load the raw materials" />;

  return (
    <StockWorkspace>
      <StockTabs tab={tab} />
      <div className="mt-[18px]">
        {tab === "materials" ? <MaterialList materials={materials.materials} suppliers={suppliers.suppliers} /> : null}
        {tab === "purchases" && purchases?.status === "ready" ? (
          <>
            <PurchaseList
              purchases={purchases.purchases}
              month={purchaseMonth}
              current={current}
              total={monthTotal?.status === "ready" ? monthTotal.report.total : null}
              materials={materials.materials}
              suppliers={suppliers.suppliers}
            />
            <OrderPager noun="purchases" {...pagerFor(page, purchases.totalPages, (target) => stockHref("purchases", { month: purchaseMonth, page: target }))} />
          </>
        ) : null}
        {tab === "suppliers" ? <SupplierList suppliers={suppliers.suppliers} materials={materials.materials} /> : null}
        {tab === "movements" && movements?.status === "ready" ? (
          <>
            <MovementList movements={movements.movements} />
            <OrderPager noun="movements" {...pagerFor(page, movements.totalPages, (target) => stockHref("movements", { page: target }))} />
          </>
        ) : null}
        {tab === "reports" && report?.status === "ready" && yearReports?.every((year) => year.status === "ready") ? (
          <ReportsPanel
            years={years.map((year, index) => {
              const loaded = yearReports[index];
              return { year, bars: loaded.status === "ready" ? yearBars(loaded.report.months, current) : [], note: yearNote(year, current) };
            })}
            report={report.report}
            months={reportMonths(current, reportMonth)}
            current={current}
          />
        ) : null}
      </div>
    </StockWorkspace>
  );
}
