import Link from "next/link";

import { TreatmentGateBox } from "@/components/treatment-gate-box";
import { Photo } from "@/components/ui/photo";
import type { Service } from "@/lib/catalogue";
import type { GateView } from "@/lib/eligibility";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/services";

// The treatment page (Public-v2-Booking, "Treatment detail"): a way back, the photograph, the name, how long and what it costs, the owner's
// description, and, beside it and in view as the words scroll (above them below 900 px of the page), the consultation gate. The board's
// "What happens on the day" and "Afterwards" are placeholders for words the owner has not written, and the API has no field for them, so
// they are not shown; the description is the one thing the owner has said.
export function TreatmentDetail({ service, gate }: { service: Service; gate: GateView }) {
  return (
    <div className="font-ui">
      <Link href="/treatments" className="link-draw inline-flex items-center gap-2 text-[15px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 6 8 12l6 6" />
        </svg>
        Treatments
      </Link>

      <div className="mt-7 grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] items-start gap-14 @max-[900px]/page:grid-cols-[minmax(0,1fr)] @max-[900px]/page:gap-8">
        <div className="min-w-0">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-card bg-cream">
            <Photo slot="treatmentFacial" sizes="(min-width: 900px) 640px, 100vw" />
          </div>
          <h1 className="mt-8 text-[length:clamp(30px,3.4vw,46px)] font-medium leading-[1.16] tracking-[-0.02em]">{service.name}</h1>
          <div className="mt-2.5 font-ref text-[15px] leading-[22px] text-ink-3">{`${formatDuration(service.durationMinutes)} · ${formatPrice(service.price)}`}</div>
          {service.description ? <p className="mt-[22px] max-w-[560px] text-[17px] font-light leading-7 text-ink-2">{service.description}</p> : null}
        </div>

        <div className="sticky top-[104px] min-w-0 @max-[900px]/page:static">
          <TreatmentGateBox gate={gate} serviceId={service.id} />
        </div>
      </div>
    </div>
  );
}
