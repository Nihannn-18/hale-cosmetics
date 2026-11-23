import { formatMovementChange, formatMovementWhen, movementTone, movementWhat, type StockMovement } from "@/lib/inventory";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";

// The Stock movements tab (Admin-v2-Materials): every change to what is in hand, newest first, in a card with the shared table: when (in the mono
// face, on Colombo's clock), the material, what happened and the change (green for more, clay for less). Only two kinds exist, a purchase and an
// adjustment (rule R5: the board's "Used in a batch" is not recorded, because nothing records consumption). The board's "Left" and "By" are not
// drawn: a movement carries neither the quantity left nor who made it. The sentence under the table is the board's, and true.
export function MovementList({ movements }: { movements: StockMovement[] }) {
  if (movements.length === 0) {
    return (
      <div className="rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
        <div className="text-[17px] font-semibold">No stock movements yet</div>
        <div className="mt-2 text-[14px] text-ink-3">Record a purchase or an adjustment and it appears here.</div>
      </div>
    );
  }

  return (
    <div>
      <div className="overflow-hidden rounded-card border border-line-1 bg-paper">
        <Table className="text-[14px]!">
          <THead>
            <tr>
              <Th>When</Th>
              <Th>Material</Th>
              <Th>What happened</Th>
              <Th className="text-right">Change</Th>
            </tr>
          </THead>
          <TBody>
            {movements.map((movement) => (
              <Tr key={movement.id}>
                <Td className="whitespace-nowrap font-ref text-[12px] text-ink-3">{formatMovementWhen(movement.createdAt)}</Td>
                <Td className="font-medium">{movement.material}</Td>
                <Td className="text-ink-2">{movementWhat(movement)}</Td>
                <Td className={movementTone(movement.quantityChange) === "gain" ? "whitespace-nowrap text-right font-semibold text-green" : "whitespace-nowrap text-right font-semibold text-clay"}>
                  {formatMovementChange(movement.quantityChange, movement.unit)}
                </Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </div>
      <p className="mt-3.5 text-[13px] leading-5 text-ink-3">
        Every change to a quantity lands here, including the ones made by recording a purchase. Nothing in this table can be edited — a mistake is corrected with another adjustment, so the history stays true.
      </p>
    </div>
  );
}
