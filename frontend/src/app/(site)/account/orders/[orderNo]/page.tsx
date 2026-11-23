import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { AccountOrder } from "@/components/account-order";
import { RetryButton } from "@/components/ui/retry-button";
import { ErrorState } from "@/components/ui/states";
import { currentSession } from "@/lib/current-session";
import { loadMyOrder } from "@/lib/my-orders";

export const metadata: Metadata = { title: "Your order" };

// One of the customer's own orders, opened from the list on the account page (Public-v2-Booking, "Order detail"). Someone else's order, a
// guest's order and an unknown reference all give the same "not here".
export default async function AccountOrderPage({ params }: PageProps<"/account/orders/[orderNo]">) {
  const { orderNo } = await params;
  const session = await currentSession();
  if (!session) redirect(`/account/login?next=${encodeURIComponent(`/account/orders/${orderNo}`)}`);
  if (session.role === "OWNER") redirect("/admin");

  const result = await loadMyOrder(orderNo);
  if (result.status === "missing") notFound();

  if (result.status !== "ready") {
    return (
      <div className="font-ui">
        <Link href="/account" className="link-draw inline-flex items-center text-[15px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
          Your account
        </Link>
        <div className="mt-6">
          <ErrorState page title="We could not load this order" retry={<RetryButton />}>
            Nothing was lost.
          </ErrorState>
        </div>
      </div>
    );
  }

  return <AccountOrder order={result.order} />;
}
