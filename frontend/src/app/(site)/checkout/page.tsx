import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";

import { CheckoutForm, type CheckoutAccount } from "@/components/checkout-form";
import { currentSession } from "@/lib/current-session";

export const metadata: Metadata = { title: "Checkout" };

// Who is logged in, for the contact section. If the API cannot be asked, the page still works as a guest's: a customer
// who is really logged in is ordered as their account by the API whatever the form shows, and an order cannot be placed
// while the API is down anyway.
async function accountOrNull(): Promise<CheckoutAccount | null> {
  try {
    const session = await currentSession();
    return session?.role === "CUSTOMER" && session.fullName
      ? { fullName: session.fullName, email: session.email }
      : null;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

export default async function CheckoutPage() {
  const account = await accountOrNull();

  return (
    <div className="max-w-[980px]">
      <h1 className="font-display text-[length:clamp(32px,4vw,52px)] font-light">Checkout</h1>
      <div className="mt-[34px]">
        <CheckoutForm account={account} />
      </div>
    </div>
  );
}
