import { OrderStepper } from "@/components/order-stepper";
import { formatPrice } from "@/lib/money";
import { formatDate, statusWord, trackSteps } from "@/lib/order-status";
import type { OrderResponse } from "@/lib/orders";

// The card of the Track an order design (also used for one order of the account): the reference, when it was placed and
// what it came to (the API's own total, never added up here), and the stepper.
export function OrderStatusCard({
  order,
}: {
  order: Pick<OrderResponse, "orderNo" | "createdAt" | "total" | "status" | "fulfilmentType" | "steps">;
}) {
  return (
    <div className="mt-[34px] rounded-md border border-espresso-900/14 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-[18px]">
        <div className="font-mono text-[15px]">{order.orderNo}</div>
        <div className="text-[13px] text-espresso-900/68">{`Placed ${formatDate(order.createdAt)} · ${formatPrice(order.total)}`}</div>
      </div>
      <p className="sr-only">Status: {statusWord(order.status)}</p>
      <OrderStepper steps={trackSteps(order)} />
    </div>
  );
}
