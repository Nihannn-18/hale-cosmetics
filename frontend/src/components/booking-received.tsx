import Link from "next/link";

import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import { primaryButton } from "@/components/button-styles";
import type { AppointmentResponse } from "@/lib/booking";
import { formatSlotTime } from "@/lib/booking-time";
import { formatDate } from "@/lib/order-status";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-espresso-900/68">{label}</span>
      <span>{value}</span>
    </div>
  );
}

// The page after a consultation or a treatment is requested. Everything on it is what the API answered when the request
// was received. The request is only a preference until the owner confirms it (rule R2), so it says so, shows the status as
// "Awaiting confirmation" and never lists a confirmed time.
export function BookingReceived({ booking }: { booking: AppointmentResponse }) {
  return (
    <div className="max-w-[720px]">
      <svg width="52" height="52" viewBox="0 0 52 52" fill="none" aria-hidden="true">
        <circle cx="26" cy="26" r="25" className="stroke-champagne-500" strokeWidth="1" />
        <path d="M15 27l8 8 15-16" className="stroke-champagne-500" strokeWidth="1.4" />
      </svg>
      <h1 className="mt-6 font-display text-[length:clamp(32px,4vw,50px)] font-light">Request received</h1>
      <p className="mt-4 max-w-[48ch] text-[16px] font-light leading-[1.8] text-espresso-900/74">
        We have your preferred time. This is not a booking yet — we will confirm it by phone.
      </p>

      <div className="mt-7 rounded-md border border-espresso-900/14 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-[18px]">
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-espresso-900/68">Reference</div>
            <div className="mt-2 font-mono text-[20px]">{booking.refNo}</div>
          </div>
          <AppointmentStatusBadge status={booking.status} variant="dot" label="Awaiting confirmation" />
        </div>
        <div className="my-5 h-px bg-espresso-900/10" />
        <div className="grid gap-[10px] text-[14px]">
          <Row label={booking.type === "TREATMENT" ? "Treatment" : "Service"} value={booking.serviceName ?? "Consultation"} />
          <Row label="Requested date" value={formatDate(booking.requestedStart)} />
          <Row label="Requested time" value={formatSlotTime(booking.requestedStart)} />
          <Row label="Practitioner" value="Assigned on confirmation" />
        </div>
      </div>

      {/* Only the reference goes in the address, never the phone: the person types that on the track page. */}
      <div className="mt-7">
        <Link href={`/track?ref=${encodeURIComponent(booking.refNo)}`} className={primaryButton}>
          Track this request
        </Link>
      </div>
    </div>
  );
}
