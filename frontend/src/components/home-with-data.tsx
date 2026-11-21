import { TreatmentsSection, VisitUs } from "@/components/home-sections";
import { loadBusinessDetails } from "@/lib/business-details";
import { loadServices } from "@/lib/shop";

// The landing page's sections that read from the API. A page file may export only the page itself (Next.js refuses other
// exports), so these async Server Components live here, where they can be tested. Neither may break the front door.

// If the API cannot be reached the section has no list of services, but it still says what it says and still links to the
// consultation request.
export async function TreatmentsWithData() {
  const result = await loadServices();
  return <TreatmentsSection services={result.status === "ready" ? result.services : []} />;
}

// If the API cannot be reached, or the owner has set no address or hours, the section leaves itself out.
export async function VisitUsWithData() {
  return <VisitUs details={await loadBusinessDetails()} />;
}
