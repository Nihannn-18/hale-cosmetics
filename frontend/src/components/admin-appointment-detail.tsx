import Link from "next/link";
import type { ReactNode } from "react";

import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import { historyFor, type AdminAppointment } from "@/lib/admin-appointments";
import { formatSlotTime } from "@/lib/booking-time";
import { formatDate } from "@/lib/order-status";
import { formatLocalPhone } from "@/lib/phone";

const BACK_LINK =
  "text-[11px] uppercase tracking-[0.16em] text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900";
const SECTION = "border-b border-hairline pb-3 text-[11px] uppercase tracking-[0.18em] text-espresso-900/68";
const LABEL = "text-[10px] uppercase tracking-[0.14em] text-espresso-900/68";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className={LABEL}>{label}</dt>
      <dd className="mt-[6px] whitespace-pre-line text-[14px]">{children}</dd>
    </div>
  );
}

function confirmedWhen(appointment: AdminAppointment): string | null {
  if (!appointment.confirmedStart) return null;
  const end = appointment.confirmedEnd ? ` to ${formatSlotTime(appointment.confirmedEnd)}` : "";
  return `${formatDate(appointment.confirmedStart)}, ${formatSlotTime(appointment.confirmedStart)}${end}`;
}

// The Appointment detail screen of the dashboard design: a way back, the reference, "Service — Customer", when it was asked
// for and the phone, the status chip, the owner's buttons, and under them the consultation outcome on the left and the history
// on the right. What the design lacks and the owner needs (the customer's email and notes, the confirmed time and what it uses,
// the owner's own reason) is listed above the history. The buttons and the outcome panel are whatever the page puts in
// `actions` and `outcome`.
export function AdminAppointmentDetail({
  appointment,
  actions,
  outcome,
}: {
  appointment: AdminAppointment;
  actions: ReactNode;
  outcome: ReactNode;
}) {
  const confirmed = confirmedWhen(appointment);

  return (
    <div className="max-w-[980px]">
      <Link href="/admin/appointments" className={BACK_LINK}>
        ← Appointment inbox
      </Link>

      <div className="mt-[18px] flex flex-wrap items-start justify-between gap-5">
        <div>
          <div className="font-mono text-[13px] text-espresso-900/68">{appointment.refNo}</div>
          <h2 className="mt-2 font-display text-[34px] font-light">{`${appointment.service?.name ?? "Consultation"} — ${appointment.customer.fullName}`}</h2>
          <div className="mt-2 text-[14px] text-espresso-900/68">
            {`Requested ${formatDate(appointment.requestedStart)}, ${formatSlotTime(appointment.requestedStart)} · ${formatLocalPhone(appointment.customer.phone)}`}
          </div>
        </div>
        <AppointmentStatusBadge status={appointment.status} variant="dot" />
      </div>

      <div className="mt-[26px]">{actions}</div>

      <div className="mt-[34px] grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-8">
        <div className="min-w-0">{outcome}</div>
        <div className="min-w-0">
          <div className={SECTION}>Customer</div>
          <dl className="mt-[18px] grid gap-4">
            <Detail label="Email">{appointment.customer.email}</Detail>
            {appointment.notes ? <Detail label="Notes">{appointment.notes}</Detail> : null}
            {confirmed ? <Detail label="Confirmed time">{confirmed}</Detail> : null}
            {appointment.resource ? <Detail label="With">{appointment.resource.name}</Detail> : null}
            {appointment.decisionReason ? <Detail label="Reason">{appointment.decisionReason}</Detail> : null}
          </dl>

          <div className={`${SECTION} mt-8`}>History</div>
          <ul>
            {historyFor(appointment).map((item, index) => (
              <li key={index} className="flex gap-[14px] border-b border-espresso-900/8 py-[15px]">
                <div className="w-[92px] flex-none whitespace-nowrap text-[12px] text-espresso-900/68">{item.when}</div>
                <div className="min-w-0 text-[14px]">{item.what}</div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
