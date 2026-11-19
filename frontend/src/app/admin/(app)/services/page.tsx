import type { Metadata } from "next";
import Link from "next/link";

import { primaryButton } from "@/components/button-styles";
import { SavedNotice } from "@/components/form-controls";
import { LoadError } from "@/components/load-error";
import { loadAdminServices } from "@/lib/admin-load";
import { formatPrice } from "@/lib/money";
import { formatDuration, serviceGate } from "@/lib/services";

export const metadata: Metadata = { title: "Services" };

export default async function ServicesPage({ searchParams }: PageProps<"/admin/services">) {
  const [result, params] = await Promise.all([loadAdminServices(), searchParams]);

  return (
    <div className="max-w-[980px]">
      {params.saved === "1" ? <SavedNotice>Service saved</SavedNotice> : null}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-[13px] text-espresso-900/68">Treatments offered in the clinic</div>
        <Link href="/admin/services/new" className={`${primaryButton} min-h-[42px] px-5 tracking-[0.14em]`}>
          New service
        </Link>
      </div>

      {result.status !== "ready" ? (
        <LoadError title="We could not load the services.">Check your connection and try again.</LoadError>
      ) : (
        <ul className="mt-[22px] border-t border-hairline">
          {result.services.map((service) => {
            const gate = serviceGate(service.kind);
            return (
              <li
                key={service.id}
                className="grid grid-cols-[minmax(0,1.4fr)_0.8fr_0.8fr_1fr] items-center gap-[18px] border-b border-espresso-900/10 py-[18px]"
              >
                <div className="min-w-0">
                  <Link href={`/admin/services/${service.id}`} className="font-display text-[21px]">
                    {service.name}
                  </Link>
                  {service.active ? null : (
                    <span className="ml-3 rounded-full border border-espresso-900/25 px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-espresso-900/68">
                      Hidden
                    </span>
                  )}
                  {service.description ? <div className="mt-1 truncate text-[12px] text-espresso-900/68">{service.description}</div> : null}
                </div>
                <div className="text-[14px]">{formatDuration(service.durationMinutes)}</div>
                <div className="text-[14px]">{formatPrice(service.price)}</div>
                <div className={`text-[12px] uppercase tracking-[0.08em] ${gate.locked ? "text-champagne-900" : "text-espresso-900/68"}`}>
                  {gate.label}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
