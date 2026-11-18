import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import { appointmentStatusWord, type AppointmentResponse } from "@/lib/booking";
import { formatSlotTime } from "@/lib/booking-time";
import { formatDate } from "@/lib/order-status";

// "26 Nov 2026, 9.30 to 10.00": a confirmed time in Colombo's clock. With no end it is just the start.
function confirmedTime(booking: AppointmentResponse): string | null {
  if (!booking.confirmedStart) return null;
  const start = `${formatDate(booking.confirmedStart)}, ${formatSlotTime(booking.confirmedStart)}`;
  return booking.confirmedEnd ? `${start} to ${formatSlotTime(booking.confirmedEnd)}` : start;
}

// The card the Track page shows for a booking request, in the shape of the order's card: the reference, what was asked for,
// the status and the API's own sentence for it, and, once the owner has confirmed, the time. It never shows the owner's
// reason, the resource or the notes: the API does not send them to a customer. A request has no confirmed time (rule R2).
export function AppointmentStatusCard({ booking }: { booking: AppointmentResponse }) {
  const confirmed = confirmedTime(booking);

  return (
    <div className="mt-[34px] rounded-md border border-espresso-900/14 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-[18px]">
        <div className="font-mono text-[15px]">{booking.refNo}</div>
        <div className="text-[13px] text-espresso-900/60">{`Requested ${formatDate(booking.requestedStart)} · ${formatSlotTime(booking.requestedStart)}`}</div>
      </div>
      <p className="mt-3 text-[14px] text-espresso-900/68">{booking.serviceName ?? "Consultation"}</p>
      <p className="sr-only">Status: {appointmentStatusWord(booking.status)}</p>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <AppointmentStatusBadge status={booking.status} />
        <p className="text-[14px] leading-[1.6]">{booking.message}</p>
      </div>
      {confirmed ? (
        <p className="mt-4 text-[14px]">
          <span className="text-espresso-900/60">Confirmed time</span> {confirmed}
        </p>
      ) : null}
    </div>
  );
}
