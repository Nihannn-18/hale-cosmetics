import type { Metadata } from "next";

import { TrackForm } from "@/components/track-form";
import { referenceFromAddress } from "@/lib/track";

export const metadata: Metadata = { title: "Track an order" };

// The Track an order page. Anyone can use it without logging in: the reference from the confirmation and the phone the order or booking
// request was made with are both needed, and the lookup is done from the browser (see TrackForm). A reference that starts with BKG- is a
// booking request. The confirmations' "Track" buttons open it with the reference already filled in.
export default async function TrackPage({ searchParams }: PageProps<"/track">) {
  const { ref } = await searchParams;

  return (
    <div className="mx-auto max-w-[860px] font-ui">
      <h1 className="t-h1">Track an order</h1>
      <p className="mt-3.5 max-w-[520px] text-[17px] font-light leading-[27px] text-ink-2">
        Use the reference we gave you and the phone number on the order. A booking reference works here too.
      </p>
      <TrackForm initialReference={referenceFromAddress(ref)} />
    </div>
  );
}
