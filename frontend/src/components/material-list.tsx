import { AddButton, AdjustMaterialButton, BuyMaterialButton, EditMaterialButton } from "@/components/stock-buttons";
import { Chip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { formatPurchaseDate, formatQuantity, levelPercent, lowLine, materialChip, type RawMaterial, type Supplier } from "@/lib/inventory";

// The Materials tab (Admin-v2-Materials): a line saying how many are below the level the owner set, Add a material, then a card with the shared
// table: the name (the button that adjusts its stock, stretched over its row) with its unit, the supplier, what is in stock, the level it is
// "Low at", a bar of one against the other, when it was last bought, and a chip. A material the API says is low (`low`: active and at or below its
// minimum, so no page holds that rule) has its quantity in clay and bold and a clay bar, its row tinted as a waiting row with a white chip, and **Record a purchase** beside the chip (decided with the developer on 2026-11-23), which opens the purchase dialog on that material. The board's "Getting low" is not drawn (no rule gives
// it a meaning); a switched-off material says so. The bar is hidden when the rows stack.
export function MaterialList({ materials, suppliers }: { materials: RawMaterial[]; suppliers: Supplier[] }) {
  const low = materials.filter((material) => material.low).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[14px] text-ink-3">{materials.length === 0 ? "No raw materials yet." : lowLine(low)}</p>
        <AddButton kind="material" materials={materials} suppliers={suppliers} />
      </div>

      {materials.length === 0 ? (
        <div className="mt-3.5 rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
          <div className="text-[17px] font-semibold">No raw materials yet</div>
          <div className="mt-2 text-[14px] text-ink-3">Add what you buy to make your products, then record what you buy of it.</div>
        </div>
      ) : (
        <div className="mt-3.5 overflow-hidden rounded-card border border-line-1 bg-paper">
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Material</Th>
                <Th>Supplier</Th>
                <Th className="text-right">In stock</Th>
                <Th className="text-right">Low at</Th>
                <Th className="w-[180px]">Level</Th>
                <Th className="text-right">Last bought</Th>
                <Th>
                  <span className="sr-only">State</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              {materials.map((material) => {
                const chip = materialChip(material);
                return (
                  <Tr key={material.id} waiting={material.low} className="relative cursor-pointer">
                    <Td>
                      <AdjustMaterialButton material={material} materials={materials} />
                      <div className="text-[12px] text-ink-3">
                        {material.unit} · <EditMaterialButton material={material} suppliers={suppliers} />
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-ink-2">{material.supplier?.name ?? "—"}</Td>
                    <Td className={material.low ? "whitespace-nowrap text-right font-bold text-clay" : "whitespace-nowrap text-right"}>{formatQuantity(material.currentStock, material.unit)}</Td>
                    <Td className="whitespace-nowrap text-right text-ink-3">{formatQuantity(material.lowStockThreshold, material.unit)}</Td>
                    <Td className="@max-[900px]/page:hidden">
                      <span aria-hidden="true" className="block h-2 overflow-hidden rounded-pill bg-line-soft">
                        <span
                          className={material.low ? "block h-full rounded-pill bg-clay" : "block h-full rounded-pill bg-ink"}
                          style={{ width: `${levelPercent(material.currentStock, material.lowStockThreshold)}%` }}
                        />
                      </span>
                    </Td>
                    <Td className="whitespace-nowrap text-right text-ink-3">{formatPurchaseDate(material.lastPurchase?.purchaseDate)}</Td>
                    <Td className="text-right">
                      <span className="inline-flex items-center gap-2.5">
                        {material.low ? <BuyMaterialButton material={material} materials={materials} suppliers={suppliers} /> : null}
                        <Chip tone={chip.tone} size="sm" onTint={material.low}>
                          {chip.word}
                        </Chip>
                      </span>
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        </div>
      )}
    </div>
  );
}
