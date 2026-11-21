import type { Metadata } from "next";

import { LoadError } from "@/components/load-error";
import { TreatmentList } from "@/components/treatment-list";
import { loadServices } from "@/lib/shop";

export const metadata: Metadata = { title: "Treatments" };

// The Treatments page: every service, each row opening its own page (a treatment's has the consultation gate, rule R1).
export default async function TreatmentsPage() {
  const result = await loadServices();

  return (
    <div>
      <h1 className="font-display text-[length:clamp(34px,4.4vw,56px)] font-light">Hale Aesthetic</h1>
      <p className="mt-4 max-w-[52ch] text-[16px] font-light leading-[1.8] text-espresso-900/74">
        Every treatment begins with a consultation. We assess your skin, then recommend what suits it. A requested
        time is not a booking until we confirm it.
      </p>

      {result.status === "error" ? (
        <LoadError title="We could not load the treatments.">Check your connection and try again.</LoadError>
      ) : (
        <TreatmentList services={result.services} />
      )}
    </div>
  );
}
