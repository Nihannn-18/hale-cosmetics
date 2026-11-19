import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminCustomerDetail } from "@/components/admin-customer-detail";
import { LoadError } from "@/components/load-error";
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

  if (result.status === "error") {
    return (
      <div>
        <Link
          href="/admin/customers"
          className="text-[11px] uppercase tracking-[0.16em] text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900"
        >
          ← Customers
        </Link>
        <LoadError title="We could not load this customer.">Check your connection and try again.</LoadError>
      </div>
    );
  }

  return <AdminCustomerDetail customer={result.customer} />;
}
