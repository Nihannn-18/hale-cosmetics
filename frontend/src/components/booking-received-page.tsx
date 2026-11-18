"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import { BookingReceived } from "@/components/booking-received";
import { describeLastBooking, readLastBookingText } from "@/lib/last-booking";
import { browserSessionStorage } from "@/lib/last-order";

// Session storage never changes under the page, so there is nothing to subscribe to.
function subscribe(): () => void {
  return () => {};
}

// A quiet placeholder for the moment before the page has read the request.
function ReceivedSkeleton() {
  return (
    <div role="status" aria-label="Loading your request" className="max-w-[720px]">
      <div aria-hidden="true" className="shimmer size-[52px] rounded-full" />
      <div aria-hidden="true" className="shimmer mt-6 h-[40px] w-[50%] rounded-[2px]" />
      <div aria-hidden="true" className="shimmer mt-4 h-[16px] w-[80%] rounded-[2px]" />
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
