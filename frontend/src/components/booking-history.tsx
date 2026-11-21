import Link from "next/link";

import { AppointmentStatusBadge } from "@/components/appointment-status-badge";
import { outlineButton } from "@/components/button-styles";
import { bookingWhen, type AppointmentSummary } from "@/lib/my-appointments";

function EmptyBookings() {
  return (
    <div className="mt-[26px] rounded-md border border-hairline px-7 py-18 text-center">
      <div aria-hidden="true" className="mx-auto mb-[18px] size-[30px] rounded-full border border-espresso-900/25" />
      <p className="font-display text-[26px]">No bookings yet</p>
      <p className="mt-2 text-[14px] text-espresso-900/68">
        Consultations and treatments you request while you are logged in will show here.
      </p>
      <Link href="/consultation" className={`${outlineButton} mt-5`}>
        Request a consultation
      </Link>
    </div>
  );
}

// The Bookings list of the Account design: the service in the display face, "14 Nov 2026, 11.00 · BKG-…" under it, and the
// status chip. A request shows as Requested, and only the owner's Confirm changes that (rule R2); once it is confirmed the
// time shown is the confirmed one.
export function BookingHistory({ bookings }: { bookings: AppointmentSummary[] }) {
  if (bookings.length === 0) return <EmptyBookings />;

  return (
    <ul className="mt-[26px]">
      {bookings.map((booking) => (
        <li
          key={booking.refNo}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-5 border-b border-espresso-900/10 py-5"
        >
          <div className="min-w-0">
            <div className="font-display text-[20px]">{booking.serviceName ?? "Consultation"}</div>
            <div className="mt-[5px] text-[13px] text-espresso-900/68">{`${bookingWhen(booking)} · ${booking.refNo}`}</div>
          </div>
          <AppointmentStatusBadge status={booking.status} />
        </li>
      ))}
    </ul>
  );
}
