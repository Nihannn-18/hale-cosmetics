import Link from "next/link";

import { AddButton } from "@/components/stock-buttons";
import { FilterPill } from "@/components/ui/filter-pill";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { formatPurchaseDate, formatQuantity, formatUnitCost, stockHref, type Purchase, type RawMaterial, type Supplier } from "@/lib/inventory";
import { formatPrice } from "@/lib/money";
import { monthName, purchaseMonths, purchasesTotalLabel } from "@/lib/report";

// The Purchases tab (Admin-v2-Materials): a pill for this month, the month before, the one before that and All, Record a purchase, then a card
// with the shared table: the day, the material, the supplier, the quantity, the unit cost and the total of each purchase, newest first. For a
// month the last row is that month's total ("December so far"): the API's own figure from the monthly report (rule R7: the page adds nothing up).
// A purchase is never edited or deleted (a wrong one is put right with an adjustment). The board writes a quantity as "4 × 50 g"; the API
// records the quantity in the material's own unit, so it is written as that ("200 g").
export function PurchaseList({
  purchases,
  month,
  current,
  total,
  materials,
  suppliers,
}: {
  purchases: Purchase[];
  month: string;
  current: string;
  // What was spent in the chosen month, from the report; null for All, or when the report could not be read.
  total: string | null;
  materials: RawMaterial[];
  suppliers: Supplier[];
}) {
  const pills = purchaseMonths(current, month);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter purchases by month" className="flex flex-wrap gap-2">
          {pills.map((pill) => (
            <FilterPill key={pill.month} href={stockHref("purchases", { month: pill.month })} selected={pill.chosen}>
              {pill.label}
            </FilterPill>
          ))}
        </nav>
        <AddButton kind="purchase" materials={materials} suppliers={suppliers} />
      </div>

      {purchases.length === 0 ? (
        <div className="mt-3.5 rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
          <div className="text-[17px] font-semibold">{month === "all" ? "No purchases yet" : `No purchases in ${monthName(month)}`}</div>
          <div className="mt-2 text-[14px] text-ink-3">{month === "all" ? "Record what you buy, and it appears here and in the report." : "Try another month, or record a purchase."}</div>
        </div>
      ) : (
        <div className="mt-3.5 overflow-hidden rounded-card border border-line-1 bg-paper">
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Date</Th>
                <Th>Material</Th>
                <Th>Supplier</Th>
                <Th className="text-right">Quantity</Th>
                <Th className="text-right">Unit cost</Th>
                <Th className="text-right">Total</Th>
              </tr>
            </THead>
            <TBody>
              {purchases.map((purchase) => (
                <Tr key={purchase.id}>
                  <Td className="whitespace-nowrap text-ink-3">{formatPurchaseDate(purchase.purchaseDate)}</Td>
                  <Td className="font-medium">{purchase.material}</Td>
                  <Td className="whitespace-nowrap text-ink-2">{purchase.supplier?.name ?? "—"}</Td>
                  <Td className="whitespace-nowrap text-right">{formatQuantity(purchase.quantity, purchase.unit)}</Td>
                  <Td className="whitespace-nowrap text-right">{formatUnitCost(purchase.unitCost, purchase.unit)}</Td>
                  <Td className="whitespace-nowrap text-right font-medium">{formatPrice(purchase.totalCost)}</Td>
                </Tr>
              ))}
            </TBody>
            {total !== null ? (
              <tfoot className="@max-[900px]/page:block">
                <tr className="border-t border-line-1 @max-[900px]/page:flex @max-[900px]/page:justify-between @max-[900px]/page:px-3.5 @max-[900px]/page:py-3">
                  <td colSpan={5} className="px-4 py-3 text-right font-semibold first:pl-7 @max-[900px]/page:p-0 @max-[900px]/page:text-left @max-[900px]/page:first:pl-0">
                    {purchasesTotalLabel(month, current)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-semibold last:pr-7 @max-[900px]/page:p-0 @max-[900px]/page:last:pr-0">{formatPrice(total)}</td>
                </tr>
              </tfoot>
            ) : null}
          </Table>
        </div>
      )}
      <p className="mt-3.5 text-[13px] leading-5 text-ink-3">
        A purchase adds to stock and to the monthly report. It cannot be edited or deleted: a wrong one is put right with an adjustment that says why.{" "}
        <Link href={stockHref("movements")} className="link-draw text-ink-2 focus-visible:focus-ring">
          See Stock movements
        </Link>
      </p>
    </div>
  );
}
