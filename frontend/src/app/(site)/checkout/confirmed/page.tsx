import type { Metadata } from "next";

import { ConfirmationPage } from "@/components/confirmation-page";

// A page that is only meaningful straight after placing an order, so search engines have no use for it.
export const metadata: Metadata = { title: "Order placed", robots: { index: false } };

export default function OrderConfirmedPage() {
  return <ConfirmationPage />;
}
