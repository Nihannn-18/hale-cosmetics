import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { LoadError } from "@/components/load-error";
import { OrderStatusCard } from "@/components/order-status-card";
import { currentSession } from "@/lib/current-session";
import { loadMyOrder } from "@/lib/my-orders";

export const metadata: Metadata = { title: "Your order" };

const BACK_LINK =
  "text-label uppercase text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900";

// One of the customer's own orders, opened from the list on the account page. It is the Track an order card (the designs
// have no page of their own for this): the reference, when it was placed, the total and the stepper. Someone else's order,
// a guest's order and an unknown reference all give the same "not here".
export default async function AccountOrderPage({ params }: PageProps<"/account/orders/[orderNo]">) {
  const { orderNo } = await params;
  const session = await currentSession();
  if (!session) redirect(`/account/login?next=${encodeURIComponent(`/account/orders/${orderNo}`)}`);
  if (session.role === "OWNER") redirect("/admin");

  const result = await loadMyOrder(orderNo);
  if (result.status === "missing") notFound();

  return (
    <div className="max-w-[720px]">
      <Link href="/account" className={BACK_LINK}>
        ← Your orders
      </Link>
      {result.status === "ready" ? (
        <>
          <h1 className="sr-only">Order {result.order.orderNo}</h1>
          <OrderStatusCard order={result.order} />
        </>
      ) : (
        <LoadError title="We could not load this order.">Check your connection and try again.</LoadError>
      )}
    </div>
  );
}
