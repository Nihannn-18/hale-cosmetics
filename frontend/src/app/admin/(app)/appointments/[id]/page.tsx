import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminAppointmentDetail } from "@/components/admin-appointment-detail";
import { AppointmentActions } from "@/components/appointment-actions";
import { AdminLoadError } from "@/components/admin-load-error";
import { OutcomePanel } from "@/components/outcome-panel";
import { SourceInvoiceActions } from "@/components/source-invoice-actions";
import { loadAdminAppointment, loadAdminResources, loadLiveInvoice } from "@/lib/admin-load";
import { parseAppointmentId } from "@/lib/admin-appointments";
import { canCreateInvoice, invoiceControl } from "@/lib/source-invoice";

export const metadata: Metadata = { title: "Appointment" };

// One appointment, with the buttons the API says may be pressed next. An id that is not a number, or an appointment that does
// not exist, is the dashboard's "not here" page; an outage is an error, never "not here". The people and rooms to choose from
// are asked for too; if that fails the dialogs still work, and the API uses the first staff member. So is its invoice: a Create
// invoice button once the appointment is Completed and has none, a link to it once there is one.
export default async function AppointmentPage({ params }: PageProps<"/admin/appointments/[id]">) {
  const id = parseAppointmentId((await params).id);
  if (id === null) notFound();

  const [result, resources] = await Promise.all([loadAdminAppointment(id), loadAdminResources()]);
  if (result.status === "missing") notFound();

  if (result.status === "error") {
    return (
      <div>
        <Link href="/admin/appointments" className="link-draw inline-flex items-center text-[14px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
          Appointments
        </Link>
        <div className="mt-3.5">
          <AdminLoadError title="We could not load this appointment" />
        </div>
      </div>
    );
  }

  const { appointment } = result;
  const invoice = invoiceControl(
    await loadLiveInvoice({ type: "APPOINTMENT", id: appointment.id, refNo: appointment.refNo }),
    canCreateInvoice({ type: "APPOINTMENT", status: appointment.status }),
  );
  return (
    <AdminAppointmentDetail
      appointment={appointment}
      actions={
        <>
          <AppointmentActions appointment={appointment} resources={resources.status === "ready" ? resources.resources : []} />
          <div className="mt-2.5 flex flex-col gap-2.5 empty:hidden">
            <SourceInvoiceActions source={{ type: "APPOINTMENT", id: appointment.id }} reference={appointment.refNo} invoice={invoice.invoice} canCreate={invoice.canCreate} />
          </div>
        </>
      }
      outcome={<OutcomePanel appointment={appointment} />}
    />
  );
}
