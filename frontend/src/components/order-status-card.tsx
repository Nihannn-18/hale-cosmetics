import { TrackTimeline } from "@/components/track-timeline";
import { StatusChip } from "@/components/ui/status-chip";
import { formatPrice } from "@/lib/money";
import { formatDate, statusWord, trackSteps } from "@/lib/order-status";
import type { OrderResponse } from "@/lib/orders";

// The card of the Track an order board (also used for one order of the account): the reference, when it was placed and what it came to (the
// API's own total, never added up here), the status as a chip, and the timeline.
export function OrderStatusCard({
  order,
}: {
  order: Pick<OrderResponse, "orderNo" | "createdAt" | "total" | "status" | "fulfilmentType" | "steps">;
}) {
  return (
    <div className="mt-7 rounded-card border border-line-1 p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="font-ref text-[18px] font-medium tracking-[0.02em]">{order.orderNo}</div>
          <div className="mt-1.5 text-[15px] text-ink-3">{`Placed ${formatDate(order.createdAt)} · ${formatPrice(order.total)}`}</div>
        </div>
        <StatusChip kind="order" status={order.status} />
      </div>
      <p className="sr-only">Status: {statusWord(order.status)}</p>
      <TrackTimeline steps={trackSteps(order)} />
    </div>
  );
}
