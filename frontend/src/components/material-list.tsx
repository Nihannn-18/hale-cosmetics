import { EditMaterialButton } from "@/components/stock-buttons";
import { formatPurchaseDate, formatQuantity, formatUnitCost, type RawMaterial, type Supplier } from "@/lib/inventory";

// The design's five columns. Below 900px the table scrolls sideways inside its box instead of squeezing the numbers.
const ROW = "grid grid-cols-[1.8fr_1fr_1fr_1fr_1fr] gap-[14px] px-[18px]";

// The Materials tab: what is in hand against the minimum, and what the last purchase cost. A material at or below its minimum
// (the API's `low` flag, so no page holds that rule) is tinted gold with its quantity in clay. The unit cost and the last
// purchase are the latest purchase's, worked out by the API.
export function MaterialList({ materials, suppliers }: { materials: RawMaterial[]; suppliers: Supplier[] }) {
  if (materials.length === 0) {
    return <p className="text-[14px] text-espresso-900/60">There are no raw materials yet. Choose New material to add the first.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-hairline">
      <div className="min-w-[640px]">
        <div className={`${ROW} border-b border-hairline py-3 text-[10px] uppercase tracking-[0.14em] text-espresso-900/50`}>
          <div>Material</div>
          <div>In hand</div>
          <div>Minimum</div>
          <div>Unit cost</div>
          <div>Last purchase</div>
        </div>
        {materials.map((material) => (
          <div key={material.id} className={`${ROW} border-b border-espresso-900/8 py-[15px] text-[14px] last:border-b-0 ${material.low ? "bg-champagne-500/6" : ""}`}>
            <div className="min-w-0">
              <EditMaterialButton material={material} suppliers={suppliers} />
            </div>
            <div className={material.low ? "text-clay-700" : ""}>{formatQuantity(material.currentStock, material.unit)}</div>
            <div className="text-espresso-900/60">{formatQuantity(material.lowStockThreshold, material.unit)}</div>
            <div>{material.lastPurchase ? formatUnitCost(material.lastPurchase.unitCost, material.unit) : "—"}</div>
            <div className="text-espresso-900/60">{formatPurchaseDate(material.lastPurchase?.purchaseDate)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
