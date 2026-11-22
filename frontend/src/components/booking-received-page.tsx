"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import { BookingReceived } from "@/components/booking-received";
import { Skeleton } from "@/components/ui/states";
import { describeLastBooking, readLastBookingText } from "@/lib/last-booking";
import { browserSessionStorage } from "@/lib/last-order";

// Session storage never changes under the page, so there is nothing to subscribe to.
function subscribe(): () => void {
  return () => {};
}

// A quiet placeholder for the moment before the page has read the request.
function ReceivedSkeleton() {
  return (
    <div role="status" aria-label="Loading your request" className="mx-auto flex max-w-[760px] flex-col items-center">
      <Skeleton className="size-[84px] rounded-pill" />
      <Skeleton className="mt-[26px] h-10 w-1/2" />
      <Skeleton className="mt-4 h-[22px] w-[30%]" />
    </div>
  );
}

// The "request received" page's body. The request that was just sent is read from this tab's session storage. Opened without
// one (a bookmark, a new tab), there is nothing to show, so it sends the person to the treatments.
export function BookingReceivedPage() {
  const router = useRouter();
  // undefined while the page has not read storage yet (the server, and hydration); null when there is no request.
  const text = useSyncExternalStore(
    subscribe,
    () => readLastBookingText(browserSessionStorage()),
    () => undefined,
  );
  const view = describeLastBooking(text);

  useEffect(() => {
    if (view.kind === "none") router.replace("/treatments");
  }, [view.kind, router]);

  if (view.kind === "booking") return <BookingReceived booking={view.booking} />;
  return <ReceivedSkeleton />;
}
