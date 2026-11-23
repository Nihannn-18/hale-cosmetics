import Link from "next/link";

import { ROW_BUTTON } from "@/components/admin-buttons";
import { FilterPill } from "@/components/ui/filter-pill";
import { StatusChip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import {
  APPOINTMENT_STATUS_FILTERS,
  APPOINTMENT_TYPE_FILTERS,
  appointmentsHref,
  type AdminAppointmentRow,
} from "@/lib/admin-appointments";
import type { AppointmentStatus, AppointmentType } from "@/lib/booking";
import { askedFor } from "@/lib/overview";
import { formatLocalPhone } from "@/lib/phone";

// The Appointments list of the dashboard (Admin-v2-Core): the status pills (and, at the right, the type pills the spec asks for, A2),
// then a table in a card where each row opens the appointment: reference, customer with their phone, service, the day and time asked for,
// the confirmed time (a dash until there is one), the status chip and a chevron. The two kinds of pill work together: pressing one keeps
// the other. Below 900 px of the page the rows stack (the table does it), the reference on its own line. The board's counts on the pills
// and its search box are not drawn: the API sends a page at a time and has no search, so a count would be a figure the page made up.
export function AdminAppointmentList({
  appointments,
  status,
  type,
}: {
  appointments: AdminAppointmentRow[];
  status: AppointmentStatus | undefined;
  type: AppointmentType | undefined;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          {APPOINTMENT_STATUS_FILTERS.map((filter) => (
            <FilterPill key={filter.label} href={appointmentsHref({ status: filter.status, type })} selected={filter.status === status}>
              {filter.label}
            </FilterPill>
          ))}
        </nav>
        <nav aria-label="Filter by type" className="flex flex-wrap gap-2">
          {APPOINTMENT_TYPE_FILTERS.map((filter) => (
            <FilterPill key={filter.label} href={appointmentsHref({ status, type: filter.type })} selected={filter.type === type}>
              {filter.label}
            </FilterPill>
          ))}
        </nav>
      </div>

      {appointments.length === 0 ? (
        <div className="mt-4 rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
          <div className="text-[17px] font-semibold">Nothing in this filter</div>
          <div className="mt-2 text-[14px] text-ink-3">Try another status or type.</div>
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-card border border-line-1 bg-paper">
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Reference</Th>
                <Th>Customer</Th>
                <Th>Service</Th>
                <Th>Asked for</Th>
                <Th>Confirmed for</Th>
                <Th>Status</Th>
                <Th>
                  <span className="sr-only">Next step</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              {appointments.map((appointment) => (
                <Tr key={appointment.id} waiting={appointment.status === "REQUESTED"} className="relative cursor-pointer">
                  <Td className="whitespace-nowrap font-ref text-[13px]">
                    <Link
                      href={`/admin/appointments/${appointment.id}`}
                      className="focus-visible:focus-ring after:absolute after:inset-0 after:content-[''] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                    >
                      {appointment.refNo}
                    </Link>
                  </Td>
                  <Td className="whitespace-nowrap">
                    <div>{appointment.customerName}</div>
                    <div className="text-[12px] text-ink-3">{formatLocalPhone(appointment.customerPhone)}</div>
                  </Td>
                  <Td className="whitespace-nowrap text-ink-2">{appointment.serviceName ?? "Consultation"}</Td>
                  <Td className="whitespace-nowrap text-ink-3">{askedFor(appointment.requestedStart)}</Td>
                  <Td className={`whitespace-nowrap ${appointment.confirmedStart ? "text-ink" : "text-ink-off"}`}>
                    {appointment.confirmedStart ? askedFor(appointment.confirmedStart) : "—"}
                  </Td>
                  <Td>
                    <StatusChip kind="appointment" status={appointment.status} size="sm" onTint={appointment.status === "REQUESTED"} />
                  </Td>
                  <Td className="whitespace-nowrap text-right @max-[900px]/page:ml-auto">
                    <span className="inline-flex items-center gap-2.5">
                      {appointment.status === "REQUESTED" ? (
                        <Link href={`/admin/appointments/${appointment.id}`} aria-label={`Review request, ${appointment.refNo}`} className={ROW_BUTTON}>
                          Review request
                        </Link>
                      ) : null}
                      <svg className="text-ink-off @max-[900px]/page:hidden" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m10 6 6 6-6 6" />
                      </svg>
                    </span>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        </div>
      )}
    </div>
  );
}
