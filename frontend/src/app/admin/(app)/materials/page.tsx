import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoadError } from "@/components/load-error";
import { LowStockBox } from "@/components/low-stock-box";
import { MaterialList } from "@/components/material-list";
import { MovementList } from "@/components/movement-list";
import { OrderPager } from "@/components/order-history";
import { PurchaseReportView } from "@/components/purchase-report";
import { StockButtons } from "@/components/stock-buttons";
import { StockTabs } from "@/components/stock-tabs";
import { StockWorkspace } from "@/components/stock-workspace";
import { SupplierList } from "@/components/supplier-list";
import { loadAdminLowStock, loadAdminMaterials, loadAdminMovements, loadAdminReport, loadAdminSuppliers } from "@/lib/admin-load";
import { parseStockTab, stockHref } from "@/lib/inventory";
import { pagerFor, parsePage } from "@/lib/my-orders";
import { currentMonth, parseReportMonth, reportMonths } from "@/lib/report";

export const metadata: Metadata = { title: "Raw materials" };

// The owner's raw materials: what is in hand (Materials), every change to it (Movements), what is running low (Low stock), what was
// spent buying them each month (Monthly report) and who they buy from (Suppliers). The tab is ?tab= in the address, the movements
// have pages (?page=) and the report has a month (?month=). The materials and suppliers are loaded for every tab, because the
// buttons in the header (record a purchase, adjust stock) choose from them.
export default async function RawMaterialsPage({ searchParams }: PageProps<"/admin/materials">) {
  const params = await searchParams;
  const tab = parseStockTab(params.tab);
  const page = parsePage(params.page);
  const current = currentMonth(new Date());
  const month = parseReportMonth(params.month, current);

  const [materials, suppliers, movements, lowStock, report] = await Promise.all([
    loadAdminMaterials(),
    loadAdminSuppliers(),
    tab === "movements" ? loadAdminMovements(page) : null,
    tab === "low-stock" ? loadAdminLowStock() : null,
    tab === "report" ? loadAdminReport(month) : null,
  ]);

  // A page number past the last one (an old bookmark) goes back to the first page of the movements.
  if (movements?.status === "ready" && movements.movements.length === 0 && page > 1) redirect(stockHref("movements"));

  if (materials.status !== "ready" || suppliers.status !== "ready" || (movements && movements.status !== "ready") || (lowStock && lowStock.status !== "ready") || (report && report.status !== "ready")) {
    return <LoadError title="We could not load the raw materials.">Check your connection and try again.</LoadError>;
  }

  return (
    <StockWorkspace>
      <div className="flex flex-wrap items-center justify-between gap-[10px]">
        <StockTabs tab={tab} />
        <StockButtons tab={tab} materials={materials.materials} suppliers={suppliers.suppliers} />
      </div>
      <div className="mt-[22px]">
        {tab === "materials" ? <MaterialList materials={materials.materials} suppliers={suppliers.suppliers} /> : null}
        {tab === "movements" && movements?.status === "ready" ? (
          <>
            <MovementList movements={movements.movements} now={new Date()} />
            <OrderPager noun="movements" {...pagerFor(page, movements.totalPages, (target) => stockHref("movements", target))} />
          </>
        ) : null}
        {tab === "low-stock" && lowStock?.status === "ready" ? <LowStockBox materials={lowStock.materials} /> : null}
        {tab === "report" && report?.status === "ready" ? <PurchaseReportView report={report.report} months={reportMonths(current, month)} current={current} /> : null}
        {tab === "suppliers" ? <SupplierList suppliers={suppliers.suppliers} /> : null}
      </div>
    </StockWorkspace>
  );
}
