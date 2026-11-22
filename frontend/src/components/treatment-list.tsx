import Link from "next/link";

import { Chip } from "@/components/ui/status-chip";
import { Skeleton } from "@/components/ui/states";
import type { Service } from "@/lib/catalogue";
import { formatPrice } from "@/lib/money";
import { formatDuration, serviceGate } from "@/lib/services";

const GRID = "mt-12 grid grid-cols-2 gap-7 @max-[900px]/page:grid-cols-1 @max-[900px]/page:gap-8";

// The treatments (Public-v2-Booking, "Treatments"): a card for each service the API sent, with its own price and length. Each card opens its
// service. A treatment opens its own page, which is where the consultation gate is; the consultation has no page of its own, because its
// request form is the page (and it has no gate). The chip says what comes first: the consultation is open to anyone, every treatment
// needs a consultation first (rule R1, enforced by the API).
export function TreatmentList({ services }: { services: Service[] }) {
  return (
    <>
      <ul className={GRID}>
        {services.map((service) => {
          const gate = serviceGate(service.kind);
          const consultation = service.kind === "CONSULTATION";
          return (
            <li key={service.id} className="min-w-0">
              <article className="flex h-full flex-col rounded-card border border-line-1 p-[30px]">
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-[24px] font-medium leading-8">{service.name}</h2>
                  <span className="flex-none">
                    <Chip tone={gate.locked ? "neutral" : "done"} size="md">
                      {gate.locked ? "Consultation first" : "Open to you"}
                    </Chip>
                  </span>
                </div>
                <div className="mt-2 font-ref text-[14px] leading-5 text-ink-3">{`${formatDuration(service.durationMinutes)} · ${formatPrice(service.price)}`}</div>
                {service.description ? <p className="mt-[18px] t-body text-ink-2">{service.description}</p> : null}
                <div className="mt-[26px] flex flex-wrap items-center gap-3">
                  <Link
                    href={consultation ? "/consultation" : `/treatments/${service.id}`}
                    aria-label={`See this treatment: ${service.name}`}
                    className="press inline-flex h-12 items-center whitespace-nowrap rounded-pill border border-ink bg-paper px-[22px] text-[16px] font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11"
                  >
                    See this treatment
                  </Link>
                  {consultation ? <span className="t-small text-ink-3">This is the one you can book without anything else.</span> : null}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </>
  );
}

// The loading state: four cards in the grid's own shape.
export function TreatmentListSkeleton() {
  return (
    <div role="status" aria-label="Loading the treatments" className={GRID}>
      {[0, 1, 2, 3].map((card) => (
        <div key={card} aria-hidden="true" className="rounded-card border border-line-1 p-7">
          <Skeleton className="h-7 w-[56%]" />
          <Skeleton className="mt-3.5 h-4 w-[34%]" />
          <Skeleton className="mt-[22px] h-4 w-[86%]" />
          <Skeleton className="mt-2 h-4 w-[72%]" />
          <Skeleton className="mt-[26px] h-12 w-[180px] rounded-pill" />
        </div>
      ))}
    </div>
  );
}
