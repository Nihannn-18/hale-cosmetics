import Link from "next/link";

import { EligibilityChip } from "@/components/eligibility-chip";
import { SearchForm } from "@/components/search-form";
import { consultationChip, type CustomerRow } from "@/lib/customers";
import { formatLocalPhone } from "@/lib/phone";

// The columns of the design: customer, phone, orders, bookings and consultation. Below 900px the Phone column is dropped (the phone
// moves under the name) and the spacing is tighter, so the chip stays on a tablet screen instead of needing a sideways scroll. The
// Consultation column never gets narrower than "Consultation needed" needs.
const ROW =
  "grid grid-cols-[1.4fr_0.5fr_0.6fr_minmax(11rem,1.4fr)] items-center gap-[10px] px-[14px] min-[900px]:grid-cols-[1.5fr_1.1fr_1fr_1fr_minmax(11rem,1.2fr)] min-[900px]:gap-[14px] min-[900px]:px-[18px]";

// The Customers screen of the dashboard: a table where each row opens the customer. The design has no search; the API has one, so
// the same box as on the Invoices screen is added. The counts and the eligibility are the API's own figures (rule R7, R1).
export function AdminCustomerList({ customers, q }: { customers: CustomerRow[]; q: string | undefined }) {
  return (
    <div>
      <SearchForm action="/admin/customers" q={q} placeholder="Search by name, phone or email" label="Search customers" />

      {customers.length === 0 ? (
        <p className="mt-[22px] text-[14px] text-espresso-900/68">{q ? `No customers match “${q}”.` : "There are no customers yet."}</p>
      ) : (
        <div className="mt-[22px] overflow-x-auto rounded-md border border-hairline">
          <div className="min-w-[460px]">
            <div className={`${ROW} border-b border-hairline py-3 text-[10px] uppercase tracking-[0.14em] text-espresso-900/68`}>
              <div>Customer</div>
              <div className="hidden min-[900px]:block">Phone</div>
              <div>Orders</div>
              <div>Bookings</div>
              <div>Consultation</div>
            </div>
            {customers.map((customer) => {
              const chip = consultationChip(customer.eligibility);
              return (
                <Link
                  key={customer.id}
                  href={`/admin/customers/${customer.id}`}
                  className={`${ROW} border-b border-espresso-900/8 py-4 text-[14px] transition-colors duration-(--motion-micro) ease-hale last:border-b-0 hover:bg-sand-50`}
                >
                  <div className="min-w-0">
                    {customer.fullName}
                    <div className="mt-[3px] text-[11px] text-espresso-900/68 min-[900px]:hidden">{formatLocalPhone(customer.phone)}</div>
                  </div>
                  <div className="hidden text-espresso-900/70 min-[900px]:block">{formatLocalPhone(customer.phone)}</div>
                  <div>{customer.orderCount}</div>
                  <div>{customer.bookingCount}</div>
                  <div>
                    <EligibilityChip text={chip.word} tone={chip.tone} />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
