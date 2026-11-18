import { formatQuantity, lowStockHeading, type RawMaterial } from "@/lib/inventory";

// The Low stock tab: the design's sand box with a gold edge, a heading that counts, and a row for each material at or below its
// minimum. The list is the API's (active materials only), so a switched-off material is never on it.
export function LowStockBox({ materials }: { materials: RawMaterial[] }) {
  if (materials.length === 0) {
    return <p className="text-[14px] text-espresso-900/60">Nothing is at or below its minimum.</p>;
  }

  return (
    <div className="rounded-md border border-champagne-100 bg-sand-75 px-[22px] py-5">
      <h2 className="font-display text-[22px]">{lowStockHeading(materials.length)}</h2>
      <ul className="mt-4 grid gap-[10px]">
        {materials.map((material) => (
          <li key={material.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-b border-espresso-900/10 pb-[10px] text-[14px]">
            <span>{material.name}</span>
            <span className="text-clay-700">
              {formatQuantity(material.currentStock, material.unit)} left · min {formatQuantity(material.lowStockThreshold, material.unit)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
