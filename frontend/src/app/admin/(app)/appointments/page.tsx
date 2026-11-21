import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AdminAppointmentList } from "@/components/admin-appointment-list";
import { LoadError } from "@/components/load-error";
import { OrderPager } from "@/components/order-history";
import { loadAdminAppointments } from "@/lib/admin-load";
import { appointmentsHref, parseAppointmentStatus, parseAppointmentType } from "@/lib/admin-appointments";
import { pagerFor, parsePage } from "@/lib/my-orders";

export const metadata: Metadata = { title: "Appointment inbox" };

// The owner's appointment inbox: newest first, in pages of 20, optionally of one status and one type (?status=REQUESTED&type=
// TREATMENT). Each row opens the appointment. Requests are only requests until the owner confirms them (rule R2).
export default async function AppointmentsPage({ searchParams }: PageProps<"/admin/appointments">) {
  const params = await searchParams;
  const status = parseAppointmentStatus(params.status);
  const type = parseAppointmentType(params.type);
  const page = parsePage(params.page);
  const result = await loadAdminAppointments(status, type, page);

  // A page number past the last one (an old bookmark) goes back to the first page of the same filters.
  if (result.status === "ready" && result.appointments.length === 0 && page > 1) redirect(appointmentsHref({ status, type }));

  if (result.status !== "ready") {
    return <LoadError title="We could not load the appointments.">Check your connection and try again.</LoadError>;
  }

  return (
    <div>
      <AdminAppointmentList appointments={result.appointments} status={status} type={type} />
      <OrderPager noun="bookings" {...pagerFor(page, result.totalPages, (target) => appointmentsHref({ status, type, page: target }))} />
    </div>
  );
}
