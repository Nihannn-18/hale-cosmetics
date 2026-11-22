import { StatusChip } from "@/components/ui/status-chip";
import { EmptyState } from "@/components/ui/states";
import { bookingWhen, type AppointmentSummary } from "@/lib/my-appointments";

// The Bookings list of the account (Public-v2-Booking, "Account"): the reference in the mono face, the service, when, and the status chip. A
// request shows as Requested, and only the owner's Confirm changes that (rule R2); once it is confirmed the time shown is the confirmed
// one, and under the list the page says that a request is not a booking.
export function BookingHistory({ bookings }: { bookings: AppointmentSummary[] }) {
  if (bookings.length === 0) {
    return (
      <div className="mt-10">
        <EmptyState page icon="calendar" title="No bookings yet" action={{ href: "/consultation", label: "Request a consultation", button: true }}>
          Consultations and treatments you have asked for appear here, with the time once we have confirmed it.
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <ul className="mt-8 flex flex-col gap-3.5">
        {bookings.map((booking) => (
          <li key={booking.refNo} className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line-1 px-6 py-[22px]">
            <div className="min-w-0">
              <div className="font-ref text-[16px] font-medium tracking-[0.02em]">{booking.refNo}</div>
              <div className="mt-[5px] text-[16px] font-medium">{booking.serviceName ?? "Consultation"}</div>
              <div className="mt-[3px] text-[15px] text-ink-3">{bookingWhen(booking)}</div>
            </div>
            <StatusChip kind="appointment" status={booking.status} />
          </li>
        ))}
      </ul>
      <p className="mt-7 text-[15px] leading-6 text-ink-3">
        A request is not a booking. Until the status reads Confirmed, the time beside it is the one you asked for, not one we have agreed.
      </p>
    </>
  );
}
