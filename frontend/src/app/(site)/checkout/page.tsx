import type { Metadata } from "next";

import { CheckoutForm } from "@/components/checkout-form";
import { currentCustomerOrNull } from "@/lib/current-customer";

export const metadata: Metadata = { title: "Checkout" };

export default async function CheckoutPage() {
  const account = await currentCustomerOrNull();

  return (
    <div className="font-ui">
      <h1 className="t-h1">Checkout</h1>
      <p className="mt-3.5 max-w-[560px] text-[17px] font-light leading-[27px] text-ink-2">
        No account needed. We call you to confirm the order and, if you are paying by transfer, to give you the bank details.
      </p>
      <div className="mt-9">
        <CheckoutForm account={account} />
      </div>
    </div>
  );
}
