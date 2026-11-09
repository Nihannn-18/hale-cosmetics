import type { Metadata } from "next";

import { LoadError } from "@/components/load-error";
import { formatPrice } from "@/lib/money";
import { formatDuration, serviceGate } from "@/lib/services";
import { loadServices } from "@/lib/shop";

export const metadata: Metadata = { title: "Treatments" };

// A read-only list for now. The detail page and the request buttons arrive in phase 4, together with the
// consultation form and the rule that a treatment request needs a suitable consultation (R1).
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
        <ul className="mt-10 border-t border-hairline">
          {result.services.map((service) => {
            const gate = serviceGate(service.kind);
            return (
              <li
                key={service.id}
                className="grid grid-cols-1 items-center gap-x-6 gap-y-3 border-b border-hairline py-[26px] md:grid-cols-[minmax(0,1.4fr)_minmax(0,2fr)_auto]"
              >
                <div className="min-w-0">
                  <h2 className="font-display text-[28px] font-normal">{service.name}</h2>
                  <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-espresso-900/50">
                    {formatDuration(service.durationMinutes)}
                  </p>
                </div>
                <p className="min-w-0 text-[15px] leading-[1.7] text-espresso-900/68">{service.description}</p>
                <div className="whitespace-nowrap md:text-right">
                  <div className="text-[18px]">{formatPrice(service.price)}</div>
                  <div
                    className={`mt-[7px] text-[11px] uppercase tracking-[0.1em] ${
                      gate.locked ? "text-champagne-900" : "text-espresso-900/45"
                    }`}
                  >
                    {gate.label}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
