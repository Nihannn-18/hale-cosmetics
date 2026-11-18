import Link from "next/link";

import type { Service } from "@/lib/catalogue";
import { formatPrice } from "@/lib/money";
import { formatDuration, serviceGate } from "@/lib/services";

// The Treatments design's rows: name and how long, what it is, the price and what comes first. Each row opens its service. A
// treatment opens its own page, which is where the consultation gate is; the consultation has no page of its own, because
// its request form is the page (and it has no gate).
export function TreatmentList({ services }: { services: Service[] }) {
  return (
    <ul className="mt-10 border-t border-hairline">
      {services.map((service) => {
        const gate = serviceGate(service.kind);
        return (
          <li key={service.id}>
            <Link
              href={service.kind === "CONSULTATION" ? "/consultation" : `/treatments/${service.id}`}
              className="grid grid-cols-1 items-center gap-x-6 gap-y-3 border-b border-hairline py-[26px] transition-colors duration-(--motion-micro) ease-hale hover:bg-champagne-500/7 md:grid-cols-[minmax(0,1.4fr)_minmax(0,2fr)_auto]"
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
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
