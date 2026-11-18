import Link from "next/link";

import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import {
  APPOINTMENT_STATUS_FILTERS,
  APPOINTMENT_TYPE_FILTERS,
  appointmentsHref,
  requestedWhen,
  type AdminAppointmentRow,
} from "@/lib/admin-appointments";
import type { AppointmentStatus, AppointmentType } from "@/lib/booking";

// The columns of the design: reference, customer, type, requested and status. Below 900px the Type column is dropped (the
// service moves under the customer's name), so Status stays on a tablet screen instead of needing a sideways scroll.
const ROW =
  "grid grid-cols-[1.1fr_1.5fr_1fr_0.9fr] items-center gap-[14px] px-[18px] min-[900px]:grid-cols-[1.1fr_1.4fr_1.2fr_1fr_0.9fr]";

const PILL = "inline-flex min-h-[34px] items-center rounded-[3px] border px-[13px] text-[12px] transition-colors duration-(--motion-micro) ease-hale";

function pillClass(chosen: boolean): string {
  return `${PILL} ${chosen ? "border-espresso-900 bg-espresso-900 text-ivory" : "border-espresso-900/20 hover:border-espresso-900/50"}`;
}

// The Appointment inbox of the dashboard: the status pills and, on the right, the type pills (the chosen ones dark), then a
// table where each row opens the appointment. A request that waits for the owner is tinted gold, as in the design. The two
// kinds of pill work together: pressing one keeps the other.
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
      <div className="flex flex-wrap items-center gap-[10px]">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-[10px]">
          {APPOINTMENT_STATUS_FILTERS.map((filter) => (
            <Link
              key={filter.label}
              href={appointmentsHref({ status: filter.status, type })}
              aria-current={filter.status === status ? "page" : undefined}
              className={pillClass(filter.status === status)}
            >
              {filter.label}
            </Link>
          ))}
        </nav>
        <nav aria-label="Filter by type" className="flex gap-2 min-[900px]:ml-auto">
          {APPOINTMENT_TYPE_FILTERS.map((filter) => (
            <Link
              key={filter.label}
              href={appointmentsHref({ status, type: filter.type })}
              aria-current={filter.type === type ? "page" : undefined}
              className={pillClass(filter.type === type)}
            >
              {filter.label}
            </Link>
          ))}
        </nav>
      </div>

      {appointments.length === 0 ? (
        <div className="mt-7 rounded-md border border-hairline px-6 py-[72px] text-center">
          <div aria-hidden="true" className="mx-auto mb-4 size-7 rounded-full border border-espresso-900/25" />
          <div className="font-display text-[24px]">Nothing in this view</div>
          <div className="mt-2 text-[13px] text-espresso-900/60">No appointments match these filters.</div>
        </div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-md border border-hairline">
          <div className="min-w-[480px]">
            <div className={`${ROW} border-b border-hairline py-3 text-[10px] uppercase tracking-[0.14em] text-espresso-900/50`}>
              <div>Reference</div>
              <div>Customer</div>
              <div className="hidden min-[900px]:block">Type</div>
              <div>Requested</div>
              <div>Status</div>
            </div>
            {appointments.map((appointment) => (
              <Link
                key={appointment.id}
                href={`/admin/appointments/${appointment.id}`}
                className={`${ROW} border-b border-espresso-900/8 py-4 text-[14px] transition-colors duration-(--motion-micro) ease-hale last:border-b-0 hover:bg-sand-50 ${
                  appointment.status === "REQUESTED" ? "bg-champagne-500/5" : ""
                }`}
              >
                <div className="font-mono text-[12px]">{appointment.refNo}</div>
                <div className="min-w-0">
                  {appointment.customerName}
                  <div className="mt-[3px] text-[11px] text-espresso-900/50 min-[900px]:hidden">
                    {appointment.serviceName ?? "Consultation"}
                  </div>
                </div>
                <div className="hidden text-espresso-900/70 min-[900px]:block">{appointment.serviceName ?? "Consultation"}</div>
                <div className="text-espresso-900/70">{requestedWhen(appointment.requestedStart)}</div>
                <div>
                  <AppointmentStatusBadge status={appointment.status} variant="compact" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
