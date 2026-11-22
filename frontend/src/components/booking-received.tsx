import { StatusChip } from "@/components/ui/status-chip";
import { PillButton } from "@/components/ui/pill-button";
import { Tick } from "@/components/ui/states";
import type { AppointmentResponse } from "@/lib/booking";
import { colomboDate, describeDay, formatSlotTime } from "@/lib/booking-time";

const ROW = "py-2";

// The page after a consultation or a treatment is requested (Public-v2-Booking, "Request received"). Everything on it is what the API answered
// when the request was received. The request is only a preference until the owner confirms it (rule R2), so it says so, shows the status
// as Requested and says "Not confirmed yet" where a confirmed time would be.
export function BookingReceived({ booking }: { booking: AppointmentResponse }) {
  const service = booking.serviceName ?? "Consultation";
  const day = colomboDate(booking.requestedStart);

  return (
    <div className="mx-auto max-w-[760px] text-center font-ui">
      <Tick large />
      <h1 className="mt-[26px] text-[length:clamp(32px,3.8vw,52px)] font-medium leading-[1.14] tracking-[-0.02em]">
        {booking.type === "TREATMENT" ? "Your treatment request is in" : "Your consultation request is in"}
      </h1>
      <div className="mt-4 font-ref text-[22px] font-medium tracking-[0.04em]">{booking.refNo}</div>
      <div className="mt-3.5">
        <StatusChip kind="appointment" status={booking.status} />
      </div>
      <p className="mx-auto mt-[22px] max-w-[480px] text-[17px] font-light leading-[27px] text-ink-2">
        This is not a booking yet. We call you on the number you gave us to agree a time, and the confirmed time appears against this reference.
      </p>

      <div className="mt-10 rounded-card border border-line-1 p-7 text-left">
        <div className="text-[13px] font-semibold text-ink-3">What you asked for</div>
        <table className="mt-3.5 w-full text-[16px] leading-[26px]">
          <tbody>
            <tr>
              <th scope="row" className={`${ROW} w-[46%] text-left font-normal text-ink-3`}>
                Service
              </th>
              <td className={ROW}>{service}</td>
            </tr>
            <tr>
              <th scope="row" className={`${ROW} text-left font-normal text-ink-3`}>
                Requested day
              </th>
              <td className={ROW}>{day ? describeDay(day) : "—"}</td>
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
              <td className={`${ROW} text-ink-3`}>Not confirmed yet</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Only the reference goes in the address, never the phone: the person types that on the track page. */}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <PillButton href={`/track?ref=${encodeURIComponent(booking.refNo)}`}>Check this reference</PillButton>
        <PillButton href="/treatments" tone="outline">
          Back to treatments
        </PillButton>
      </div>
    </div>
  );
}
