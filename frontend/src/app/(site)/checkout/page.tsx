import type { Metadata } from "next";

import { CheckoutForm } from "@/components/checkout-form";
import { currentCustomerOrNull } from "@/lib/current-customer";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const account = await currentCustomerOrNull();

  return (
    <div className="max-w-[980px]">
      <h1 className="font-display text-[length:clamp(32px,4vw,52px)] font-light">Checkout</h1>
      <div className="mt-[34px]">
        <CheckoutForm account={account} />
      </div>
    </div>
  );
}
