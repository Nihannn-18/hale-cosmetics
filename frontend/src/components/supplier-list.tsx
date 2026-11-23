import { AddButton, EditSupplierButton } from "@/components/stock-buttons";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import type { RawMaterial, Supplier } from "@/lib/inventory";

// The Suppliers tab (Admin-v2-Materials): Add a supplier, then a card with the shared table: the name (the button that edits the supplier), the
// phone as it was typed (a supplier may be a landline or a number abroad), and how many materials have this supplier as their usual one (counted from the materials the page already has). The
// board's "Bought this year" and "Last order" are not drawn: the API sends a supplier's name and phone only, and the page would have to add up
// purchases to make them (rule R7).
export function SupplierList({ suppliers, materials }: { suppliers: Supplier[]; materials: RawMaterial[] }) {
  return (
    <div>
      <div className="flex justify-end">
        <AddButton kind="supplier" materials={materials} suppliers={suppliers} />
      </div>

      {suppliers.length === 0 ? (
        <div className="mt-3.5 rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
          <div className="text-[17px] font-semibold">No suppliers yet</div>
          <div className="mt-2 text-[14px] text-ink-3">Add who you buy from. A supplier can be chosen on a material and on a purchase.</div>
        </div>
      ) : (
        <div className="mt-3.5 overflow-hidden rounded-card border border-line-1 bg-paper">
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Supplier</Th>
                <Th>Phone</Th>
                <Th className="text-right">Materials</Th>
              </tr>
            </THead>
            <TBody>
              {suppliers.map((supplier) => (
                <Tr key={supplier.id}>
                  <Td>
                    <EditSupplierButton supplier={supplier} />
                  </Td>
                  <Td className="whitespace-nowrap text-ink-2">{supplier.phone ?? "—"}</Td>
                  <Td className="text-right">{materials.filter((material) => material.supplier?.id === supplier.id).length}</Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </div>
      )}
    </div>
  );
}
