"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import { OrderConfirmation } from "@/components/order-confirmation";
import { Skeleton } from "@/components/ui/states";
import { browserSessionStorage, describeLastOrder, readLastOrderText } from "@/lib/last-order";

// Session storage never changes under the page, so there is nothing to subscribe to.
function subscribe(): () => void {
  return () => {};
}

// A quiet placeholder for the moment before the page has read the order.
function ConfirmationSkeleton() {
  return (
    <div role="status" aria-label="Loading your order" className="mx-auto flex max-w-[760px] flex-col items-center">
      <Skeleton className="size-[84px] rounded-pill" />
      <Skeleton className="mt-6 h-10 w-1/2" />
      <Skeleton className="mt-3.5 h-[18px] w-[30%]" />
    </div>
  );
}

// The confirmation page's body. The order that was just placed is read from this tab's session storage. Opened without
// one (a bookmark, a new tab), there is nothing to confirm, so it sends the person to the shop.
export function ConfirmationPage() {
  const router = useRouter();
  // undefined while the page has not read storage yet (the server, and hydration); null when there is no order.
  const text = useSyncExternalStore(
    subscribe,
    () => readLastOrderText(browserSessionStorage()),
    () => undefined,
  );
  const view = describeLastOrder(text);

  useEffect(() => {
    if (view.kind === "none") router.replace("/shop");
  }, [view.kind, router]);

  if (view.kind === "order") return <OrderConfirmation order={view.order} />;
  return <ConfirmationSkeleton />;
}
