import type { Metadata } from "next";

import { ConsultationForm } from "@/components/consultation-form";
import { Photo } from "@/components/ui/photo";
import { currentCustomerOrNull } from "@/lib/current-customer";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/services";
import { loadServices } from "@/lib/shop";

export const metadata: Metadata = { title: "Request a consultation" };

// What the consultation costs and how long it takes are the API's (the service of that kind), so the page never writes a figure of its own;
// without them (the API could not be reached) the sentence leaves them out.
async function ConsultationFacts() {
  const result = await loadServices();
  const service = result.status === "ready" ? result.services.find((candidate) => candidate.kind === "CONSULTATION") : undefined;
  const facts = service ? `${formatDuration(service.durationMinutes)}, ${formatPrice(service.price)}. ` : "";

  return (
    <p className="mt-4 max-w-[580px] text-[20px] font-light leading-[30px] text-ink-2">
      {facts}We look at your skin, talk about what you want, and tell you which treatments suit you and which do not.
    </p>
  );
}

// The Consultation request page (Public-v2-Booking, "Consultation request"). Anyone can use it without logging in: a guest gives a name, a
// phone and an email, and a logged-in customer is requested as their account. The request is not a booking until the owner confirms it
// (rule R2), and the page says what happens after it is sent.
export default async function ConsultationPage() {
  const account = await currentCustomerOrNull();

  return (
    <div className="font-ui">
      <h1 className="t-h1">Request a consultation</h1>
      <ConsultationFacts />
      <p className="mt-3.5 max-w-[580px] t-body text-ink-3">You do not need an account for this one.</p>

      <div className="mt-11 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-14 @max-[900px]/page:grid-cols-[minmax(0,1fr)] @max-[900px]/page:gap-8">
        <ConsultationForm account={account} />
        <aside>
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-card bg-cream">
            <Photo slot="consultation" sizes="(min-width: 900px) 520px, 100vw" />
          </div>
          <div className="mt-7 rounded-card border border-line-1 p-6">
            <h2 className="text-[17px] font-semibold">What happens after you send it</h2>
            <ol className="mt-3.5 list-decimal pl-5 text-[15px] leading-[25px] text-ink-2">
              <li>The request reaches the owner. Nothing is booked yet.</li>
              <li>We call you on the number above to agree a time.</li>
              <li>The confirmed time appears against your reference.</li>
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
