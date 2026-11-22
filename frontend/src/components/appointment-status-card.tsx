import { StatusChip } from "@/components/ui/status-chip";
import { CHIP_COLOURS, statusChip } from "@/lib/status-chip";
import { appointmentStatusWord, type AppointmentResponse } from "@/lib/booking";
import { formatSlotTime } from "@/lib/booking-time";
import { formatDate } from "@/lib/order-status";

// "26 Nov 2026, 9.30 to 10.00": a confirmed time in Colombo's clock. With no end it is just the start.
function confirmedTime(booking: AppointmentResponse): string | null {
  if (!booking.confirmedStart) return null;
  const start = `${formatDate(booking.confirmedStart)}, ${formatSlotTime(booking.confirmedStart)}`;
  return booking.confirmedEnd ? `${start} to ${formatSlotTime(booking.confirmedEnd)}` : start;
}

const ROW = "py-[7px]";

// The card the Track page shows for a booking request (Public-v2-Shopping, "Track", a booking): the reference, what was asked for and when,
// the status as a chip, the API's own sentence for it in a tinted box (for a request, that it is not a booking yet), and the details. It
// never shows the owner's reason, the resource or the notes: the API does not send them to a customer. A request has no confirmed time
// (rule R2), and says so.
export function AppointmentStatusCard({ booking }: { booking: AppointmentResponse }) {
  const confirmed = confirmedTime(booking);
  const tint = CHIP_COLOURS[statusChip("appointment", booking.status).tone].classes.split(" ")[0];
  const when = `${formatDate(booking.requestedStart)}, ${formatSlotTime(booking.requestedStart)}`;

  return (
    <div className="mt-7 rounded-card border border-line-1 p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="font-ref text-[18px] font-medium tracking-[0.02em]">{booking.refNo}</div>
          <div className="mt-1.5 text-[15px] text-ink-3">{`${booking.serviceName ?? "Consultation"} · requested ${when}`}</div>
        </div>
        <StatusChip kind="appointment" status={booking.status} />
      </div>
      <p className="sr-only">Status: {appointmentStatusWord(booking.status)}</p>
      <div className={`mt-5 rounded-panel px-[18px] py-4 text-[15px] leading-[23px] text-ink-2 ${tint}`}>{booking.message}</div>
      <table className="mt-5 w-full text-[15px] leading-6">
        <tbody>
          <tr>
            <th scope="row" className={`${ROW} w-[42%] text-left font-normal text-ink-3`}>
              Service
            </th>
            <td className={ROW}>{booking.serviceName ?? "Consultation"}</td>
          </tr>
          <tr>
            <th scope="row" className={`${ROW} text-left font-normal text-ink-3`}>
              Requested date
            </th>
            <td className={ROW}>{formatDate(booking.requestedStart)}</td>
          </tr>
          <tr>
            <th scope="row" className={`${ROW} text-left font-normal text-ink-3`}>
              Requested time
            </th>
            <td className={ROW}>{formatSlotTime(booking.requestedStart)}</td>
          </tr>
          <tr>
            <th scope="row" className={`${ROW} text-left font-normal text-ink-3`}>
              Confirmed time
            </th>
            <td className={confirmed ? ROW : `${ROW} text-ink-3`}>{confirmed ?? "Not confirmed yet"}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
