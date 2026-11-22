import type { Metadata } from "next";

import { TreatmentList, TreatmentListSkeleton } from "@/components/treatment-list";
import { Photo } from "@/components/ui/photo";
import { ErrorState } from "@/components/ui/states";
import { RetryButton } from "@/components/ui/retry-button";
import { business } from "@/lib/business";
import { treatmentsLead } from "@/lib/services";
import { loadServices } from "@/lib/shop";

export const metadata: Metadata = { title: "Treatments" };

// The Treatments page (Public-v2-Booking, "Treatments"): the heading and what every treatment starts with on the left, the consultation
// room on the right, and a card for each service, each opening its own page (a treatment's has the consultation gate, rule R1).
export default async function TreatmentsPage() {
  const result = await loadServices();
  const count = result.status === "ready" ? result.services.length : 0;

  return (
    <div className="font-ui">
      <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-14 @max-[900px]/page:grid-cols-[minmax(0,1fr)] @max-[900px]/page:gap-8">
        <div>
          <h1 className="t-h1">Treatments</h1>
          <p className="mt-[18px] max-w-[520px] text-[20px] font-light leading-[30px] text-ink-2">{treatmentsLead(count)}</p>
          <p className="mt-[18px] max-w-[520px] t-body text-ink-3">
            Nothing here is bookable on the spot. You send a request, we call you back, and the time is yours only once we have confirmed it.
          </p>
        </div>
        <div className="relative aspect-square w-full overflow-hidden rounded-card bg-cream">
          <Photo slot="consultation" sizes="(min-width: 900px) 520px, 100vw" />
        </div>
      </div>

      {result.status === "error" ? (
        <div className="mt-12">
          <ErrorState title="We could not load the treatments" retry={<RetryButton />}>
            This is on us, not on you. Try again, and if it keeps happening call us on {business.phone}.
          </ErrorState>
        </div>
      ) : (
        <TreatmentList services={result.services} />
      )}
    </div>
  );
}
