import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminCustomerDetail } from "@/components/admin-customer-detail";
import { AdminLoadError } from "@/components/admin-load-error";
import { loadAdminCustomer } from "@/lib/admin-load";
import { parseCustomerId } from "@/lib/customers";

export const metadata: Metadata = { title: "Customer" };

// One customer, with their consultation status, orders and bookings. An id that is not a number, or a customer that does not exist,
// is the dashboard's "not here" page; an outage is an error, never "not here".
export default async function CustomerPage({ params }: PageProps<"/admin/customers/[id]">) {
  const id = parseCustomerId((await params).id);
  if (id === null) notFound();

  const result = await loadAdminCustomer(id);
  if (result.status === "missing") notFound();

  if (result.status === "error") return <AdminLoadError title="We could not load this customer" />;

  return <AdminCustomerDetail customer={result.customer} />;
}
