import Link from "next/link";

import { ADD_BUTTON } from "@/components/admin-buttons";
import { FilterPill } from "@/components/ui/filter-pill";
import { Chip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { gateChip, matchesServiceShow, offerChip, SERVICE_FILTERS, serviceCounts, servicesHref, type ServiceShow } from "@/lib/admin-catalogue";
import type { AdminService } from "@/lib/admin-types";
import { formatPrice } from "@/lib/money";
import { formatDuration } from "@/lib/services";

function emptyTitle(show: ServiceShow | undefined): string {
  if (show === "live") return "Nothing is offered";
  if (show === "withdrawn") return "Nothing is withdrawn";
  return "No services yet";
}

// The Services list of the dashboard (Admin-v2-Catalogue): the three filter pills with their counts and Add a service, then a card with the
// shared table where each row opens the service: the name, the duration in the mono face, the price, whether a consultation comes first, whether
// the site offers it, a chevron. Whether a consultation comes first is read from the service's kind (R1 gates every treatment and never the
// consultation), so it is never a choice. The sentence under the table is the board's: it says what taking a service off the site does.
export function AdminServiceList({ services, show }: { services: AdminService[]; show: ServiceShow | undefined }) {
  const counts = serviceCounts(services);
  const shown = services.filter((service) => matchesServiceShow(service, show));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter services" className="flex flex-wrap gap-2">
          {SERVICE_FILTERS.map((filter) => (
            <FilterPill key={filter.label} href={servicesHref(filter.show)} selected={filter.show === show} count={counts[filter.show ?? "all"]}>
              {filter.label}
            </FilterPill>
          ))}
        </nav>
        <Link href="/admin/services/new" className={ADD_BUTTON}>
          Add a service
        </Link>
      </div>

      {shown.length === 0 ? (
        <div className="mt-4 rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
          <div className="text-[17px] font-semibold">{emptyTitle(show)}</div>
          <div className="mt-2 text-[14px] text-ink-3">{show ? "Try another filter." : "Add the first one."}</div>
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-card border border-line-1 bg-paper">
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Service</Th>
                <Th className="text-right">Duration</Th>
                <Th className="text-right">Price</Th>
                <Th>Consultation first</Th>
                <Th>On the site</Th>
                <Th>
                  <span className="sr-only">Open</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              {shown.map((service) => {
                const gate = gateChip(service.kind);
                const offer = offerChip(service);
                return (
                  <Tr key={service.id} className="relative cursor-pointer">
                    <Td>
                      <Link
                        href={`/admin/services/${service.id}`}
                        className="font-medium focus-visible:focus-ring after:absolute after:inset-0 after:content-[''] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                      >
                        {service.name}
                      </Link>
                    </Td>
                    <Td className="whitespace-nowrap text-right font-ref text-[13px]">{formatDuration(service.durationMinutes)}</Td>
                    <Td className="whitespace-nowrap text-right">{formatPrice(service.price)}</Td>
                    <Td>
                      <Chip tone={gate.tone} size="sm">
                        {gate.word}
                      </Chip>
                    </Td>
                    <Td>
                      <Chip tone={offer.tone} size="sm">
                        {offer.word}
                      </Chip>
                    </Td>
                    <Td className="text-right @max-[900px]/page:hidden">
                      <svg className="inline text-ink-off" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m10 6 6 6-6 6" />
                      </svg>
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        </div>
      )}

      <p className="mt-3.5 text-[13px] leading-5 text-ink-3">
        Taking a service off the site shows the withdrawn state on its treatment page. It does not touch appointments already booked against it.
      </p>
    </div>
  );
}
