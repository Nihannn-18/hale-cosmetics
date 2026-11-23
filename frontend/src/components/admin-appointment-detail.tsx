import Link from "next/link";
import type { ReactNode } from "react";

import { AdminCard } from "@/components/admin-card";
import { StatusChip } from "@/components/ui/status-chip";
import { historyFor, sentWhen, type AdminAppointment } from "@/lib/admin-appointments";
import { colomboDate, describeDay, formatSlotTime } from "@/lib/booking-time";
import { whatsAppLink } from "@/lib/order-actions";
import { formatLocalPhone } from "@/lib/phone";

const ROW = "border-t border-line-soft first:border-t-0";
const LABEL = "w-[40%] px-[18px] py-3 text-left align-top text-[14px] font-normal text-ink-3";
const VALUE = "px-[18px] py-3 text-[14px] whitespace-pre-line";

function serviceText(appointment: AdminAppointment): string {
  const service = appointment.service;
  return service ? `${service.name} · ${service.durationMinutes} min` : "Consultation";
}

// "Tuesday 8 December 2026, 10.30 to 11.30", on Colombo's clock.
function confirmedText(appointment: AdminAppointment): string | null {
  if (!appointment.confirmedStart) return null;
  const end = appointment.confirmedEnd ? ` to ${formatSlotTime(appointment.confirmedEnd)}` : "";
  return `${describeDay(colomboDate(appointment.confirmedStart))}, ${formatSlotTime(appointment.confirmedStart)}${end}`;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr className={ROW}>
      <th scope="row" className={LABEL}>
        {label}
      </th>
      <td className={VALUE}>{children}</td>
    </tr>
  );
}

const SIDE_BUTTON =
  "press inline-flex h-action w-full items-center justify-center gap-[9px] rounded-pill border bg-paper text-[14px] font-medium text-ink transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring";

// One appointment (Admin-v2-Core, "Appointment detail"): a way back, the reference in the mono face with when it was sent, the status chip;
// then on the left what was asked for, the outcome card and the history, and on the right the customer and "What you can do". The
// board's customer chips ("3 bookings", "12 orders") and the service's price are not drawn: the appointment does not carry them. What the
// board lacks and the owner needs (the confirmed time's end and what it uses, the owner's own reason) sits in What was asked for. The
// buttons (with their dialogs) and the outcome card are whatever the page puts in `actions` and `outcome`.
export function AdminAppointmentDetail({
  appointment,
  actions,
  outcome,
}: {
  appointment: AdminAppointment;
  actions: ReactNode;
  outcome: ReactNode;
}) {
  const confirmed = confirmedText(appointment);
  const whatsApp = whatsAppLink(appointment.customer.phone, appointment.customer.fullName, appointment.refNo, "booking request");

  return (
    <div>
      <Link href="/admin/appointments" className="link-draw inline-flex items-center gap-[7px] text-[14px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 6 8 12l6 6" />
        </svg>
        Appointments
      </Link>

      <div className="mt-3.5 flex flex-wrap items-end justify-between gap-3.5">
        <div>
          <div className="font-ref text-[26px] font-medium tracking-[0.02em]">{appointment.refNo}</div>
          <div className="mt-[5px] text-[14px] text-ink-3">
            {`Sent ${sentWhen(appointment.createdAt)} · ${serviceText(appointment)}`}
          </div>
        </div>
        <StatusChip kind="appointment" status={appointment.status} />
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start gap-5 @max-[900px]/page:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-5">
          <AdminCard title="What was asked for">
            <table className="w-full">
              <tbody>
                <Row label="Service">{serviceText(appointment)}</Row>
                <Row label="Day asked for">{describeDay(colomboDate(appointment.requestedStart))}</Row>
                <Row label="Time asked for">{formatSlotTime(appointment.requestedStart)}</Row>
                <Row label="Confirmed for">
                  <span className={confirmed ? "text-ink" : "text-ink-3"}>{confirmed ?? "Not confirmed yet"}</span>
                </Row>
                {appointment.resource ? <Row label="With">{appointment.resource.name}</Row> : null}
                <Row label="What they wrote">
                  {appointment.notes ? <span className="text-ink-2">{appointment.notes}</span> : <span className="text-ink-3">Nothing written</span>}
                </Row>
                {appointment.decisionReason ? <Row label="Your reason">{appointment.decisionReason}</Row> : null}
              </tbody>
            </table>
          </AdminCard>

          {outcome}

          <AdminCard title="History">
            <ul className="py-2">
              {historyFor(appointment).map((item, index) => (
                <li key={index} className="flex gap-3.5 px-[18px] py-2.5 text-[14px]">
                  <span className="w-[136px] flex-none font-ref text-[12px] text-ink-3">{item.when ?? "—"}</span>
                  <span className="min-w-0 flex-1 text-ink-2">{item.what}</span>
                </li>
              ))}
            </ul>
          </AdminCard>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <AdminCard title="Customer">
            <div className="px-[18px] py-4">
              <div className="text-[17px] font-medium">{appointment.customer.fullName}</div>
              <div className="mt-1.5 text-[14px] leading-[22px] text-ink-2">
                {formatLocalPhone(appointment.customer.phone)}
                <br />
                {appointment.customer.email}
              </div>
              {whatsApp ? (
                <a href={whatsApp} target="_blank" rel="noopener noreferrer" className={`${SIDE_BUTTON} mt-4 border-ink`}>
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 18.5 6.2 15A7.5 7.5 0 1 1 9 17.8z" />
                  </svg>
                  Message on WhatsApp
                </a>
              ) : null}
              <Link href={`/admin/customers/${appointment.customer.id}`} className={`${SIDE_BUTTON} mt-2.5 border-line-1 hover:border-ink`}>
                Open the customer
              </Link>
            </div>
          </AdminCard>

          <AdminCard title="What you can do">
            <div className="px-[18px] py-4">{actions}</div>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
