import type { Metadata } from "next";

import { ConsultationForm } from "@/components/consultation-form";
import { currentCustomerOrNull } from "@/lib/current-customer";

export const metadata: Metadata = { title: "Request a consultation" };

// The Consultation request page. Anyone can use it without logging in: a guest gives a name, a phone and an email, and a
// logged-in customer is requested as their account. The request is not a booking until the owner confirms it (rule R2).
export default async function ConsultationPage() {
  const account = await currentCustomerOrNull();

  return (
    <div className="max-w-[860px]">
      <h1 className="font-display text-[length:clamp(32px,4vw,50px)] font-light">Request a consultation</h1>
      <p className="mt-[14px] max-w-[50ch] text-[16px] font-light leading-[1.8] text-espresso-900/74">
        Tell us when suits you and what concerns you. We reply with a confirmed time — your request is not a booking until
        then.
      </p>
      <ConsultationForm account={account} />
    </div>
  );
}
