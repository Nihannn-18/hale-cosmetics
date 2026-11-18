import type { Metadata } from "next";

import { TrackForm } from "@/components/track-form";
import { referenceFromAddress } from "@/lib/track";

export const metadata: Metadata = { title: "Track an order" };

// The Track an order page. Anyone can use it without logging in: the reference from the confirmation and the phone the
// order or booking request was made with are both needed, and the lookup is done from the browser (see TrackForm). A
// reference that starts with BKG- is a booking request. The confirmations' "Track" buttons open it with the reference
// already filled in.
export default async function TrackPage({ searchParams }: PageProps<"/track">) {
  const { ref } = await searchParams;

  return (
    <div className="max-w-[720px]">
      <h1 className="font-display text-[length:clamp(32px,4vw,50px)] font-light">Track an order</h1>
      <p className="mt-[14px] max-w-[46ch] text-[16px] font-light leading-[1.8] text-espresso-900/74">
        Enter the reference number from your confirmation and the phone number you ordered or booked with.
      </p>
      <TrackForm initialReference={referenceFromAddress(ref)} />
    </div>
  );
}
