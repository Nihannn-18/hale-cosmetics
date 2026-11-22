import { TreatmentListSkeleton } from "@/components/treatment-list";
import { treatmentsLead } from "@/lib/services";

// Shown at once when someone navigates to the treatments, while the server renders the page: the heading and the words stay, and the
// cards are a skeleton. It sits in the list's own route group, like the shop's, so that a treatment that is not there still answers 404:
// a loading screen above the treatment's page would have sent "200" before the page knew.
export default function TreatmentsLoading() {
  return (
    <div className="font-ui">
      <h1 className="t-h1">Treatments</h1>
      <p className="mt-[18px] max-w-[520px] text-[20px] font-light leading-[30px] text-ink-2">{treatmentsLead(0)}</p>
      <TreatmentListSkeleton />
    </div>
  );
}
