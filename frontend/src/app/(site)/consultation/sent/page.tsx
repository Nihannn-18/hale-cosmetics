import type { Metadata } from "next";

import { BookingReceivedPage } from "@/components/booking-received-page";

// A page that is only meaningful straight after sending a request, so search engines have no use for it.
export const metadata: Metadata = { title: "Request received", robots: { index: false } };

export default function RequestReceivedPage() {
  return <BookingReceivedPage />;
}
