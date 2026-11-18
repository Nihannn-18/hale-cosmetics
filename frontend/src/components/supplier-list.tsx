import { EditSupplierButton } from "@/components/stock-buttons";
import type { Supplier } from "@/lib/inventory";

const ROW = "grid grid-cols-[1.8fr_1fr] gap-[14px] px-[18px]";

// The Suppliers tab (not in the designs: the owner needs somewhere to keep who they buy from). A name and a phone; a supplier
// is chosen on a material and on a purchase.
export function SupplierList({ suppliers }: { suppliers: Supplier[] }) {
  if (suppliers.length === 0) {
    return <p className="text-[14px] text-espresso-900/60">There are no suppliers yet. Choose New supplier to add the first.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-hairline">
      <div className="min-w-[420px]">
        <div className={`${ROW} border-b border-hairline py-3 text-[10px] uppercase tracking-[0.14em] text-espresso-900/50`}>
          <div>Supplier</div>
          <div>Phone</div>
        </div>
        {suppliers.map((supplier) => (
          <div key={supplier.id} className={`${ROW} border-b border-espresso-900/8 py-[15px] text-[14px] last:border-b-0`}>
            <div className="min-w-0">
              <EditSupplierButton supplier={supplier} />
            </div>
            <div className="text-espresso-900/60">{supplier.phone ?? "—"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
