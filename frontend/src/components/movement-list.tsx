import { formatMovementChange, formatMovementDate, movementTone, movementTypeWord, type StockMovement } from "@/lib/inventory";

const ROW = "grid grid-cols-[1fr_1.6fr_1fr_1fr_1.4fr] gap-[14px] px-[18px]";

// The Movements tab: every change to what is in hand, newest first. Only two kinds exist, a purchase and an adjustment (rule R5:
// the design's "Used in batch" is not recorded, because nothing records consumption). A purchase has no reason to give, so its
// Reason is a dash. `now` is what "this year" means for the dates.
export function MovementList({ movements, now }: { movements: StockMovement[]; now: Date }) {
  if (movements.length === 0) {
    return <p className="text-[14px] text-espresso-900/60">There are no stock movements yet. Record a purchase or an adjustment and it appears here.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-md border border-hairline">
      <div className="min-w-[640px]">
        <div className={`${ROW} border-b border-hairline py-3 text-[10px] uppercase tracking-[0.14em] text-espresso-900/50`}>
          <div>Date</div>
          <div>Material</div>
          <div>Type</div>
          <div>Change</div>
          <div>Reason</div>
        </div>
        {movements.map((movement) => (
          <div key={movement.id} className={`${ROW} border-b border-espresso-900/8 py-[15px] text-[14px] last:border-b-0`}>
            <div className="text-espresso-900/65">{formatMovementDate(movement.createdAt, now)}</div>
            <div className="min-w-0">{movement.material}</div>
            <div className="text-[13px] text-espresso-900/70">{movementTypeWord(movement.type)}</div>
            <div className={movementTone(movement.quantityChange) === "gain" ? "text-forest-700" : "text-clay-700"}>
              {formatMovementChange(movement.quantityChange, movement.unit)}
            </div>
            <div className="min-w-0 text-[13px] text-espresso-900/60">{movement.reason ?? "—"}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
