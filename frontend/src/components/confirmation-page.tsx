"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import { OrderConfirmation } from "@/components/order-confirmation";
import { browserSessionStorage, describeLastOrder, readLastOrderText } from "@/lib/last-order";

// Session storage never changes under the page, so there is nothing to subscribe to.
function subscribe(): () => void {
  return () => {};
}

// A quiet placeholder for the moment before the page has read the order.
function ConfirmationSkeleton() {
  return (
    <div role="status" aria-label="Loading your order" className="max-w-[720px]">
      <div aria-hidden="true" className="shimmer size-[52px] rounded-full" />
      <div aria-hidden="true" className="shimmer mt-6 h-[40px] w-[50%] rounded-[2px]" />
      <div aria-hidden="true" className="shimmer mt-4 h-[16px] w-[80%] rounded-[2px]" />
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
