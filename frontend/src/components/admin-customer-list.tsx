import Link from "next/link";

import { AdminSearchForm } from "@/components/admin-search-form";
import { Chip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { consultationChip, peopleLine, type CustomerRow } from "@/lib/customers";
import { formatLocalPhone } from "@/lib/phone";

// The Customers list of the dashboard (Admin-v2-Billing): how many people there are beside the search box, then a table in a card where each
// row opens the customer: the name (the link, stretched over its row) with the email under it, the phone, the orders and appointments they
// have, the consultation chip, a chevron. Below 900 px of the page the rows stack. Every figure is the API's own (R7); the chip is the
// outcome the owner recorded (R1). The board's "Last seen" column is not drawn: the customer list carries no such date.
export function AdminCustomerList({ customers, q, total }: { customers: CustomerRow[]; q: string | undefined; total: number }) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {customers.length > 0 ? <p className="text-[14px] text-ink-3">{peopleLine(total, q)}</p> : null}
        <AdminSearchForm action="/admin/customers" q={q} placeholder="Name, phone or email" label="Search customers" />
      </div>

      {customers.length === 0 ? (
        <div className="mt-4 rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
          <div className="text-[17px] font-semibold">{q ? `No customers match “${q}”` : "No customers yet"}</div>
          <div className="mt-2 text-[14px] text-ink-3">{q ? "Try a name, a phone number or an email address, or clear the search." : "People appear here once they have ordered or asked for an appointment."}</div>
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-card border border-line-1 bg-paper">
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Customer</Th>
                <Th>Phone</Th>
                <Th className="text-right">Orders</Th>
                <Th className="text-right">Appointments</Th>
                <Th>Consultation</Th>
                <Th>
                  <span className="sr-only">Open</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              {customers.map((customer) => {
                const chip = consultationChip(customer.eligibility);
                return (
                  <Tr key={customer.id} className="relative cursor-pointer">
                    <Td>
                      <Link
                        href={`/admin/customers/${customer.id}`}
                        className="font-medium focus-visible:focus-ring after:absolute after:inset-0 after:content-[''] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                      >
                        {customer.fullName}
                      </Link>
                      {customer.email ? <div className="text-[12px] text-ink-3">{customer.email}</div> : null}
                    </Td>
                    <Td className="whitespace-nowrap text-ink-2">{formatLocalPhone(customer.phone)}</Td>
                    <Td className="text-right">{customer.orderCount}</Td>
                    <Td className="text-right">{customer.bookingCount}</Td>
                    <Td>
                      <Chip tone={chip.tone} size="sm">
                        {chip.word}
                      </Chip>
                    </Td>
                    <Td className="text-right @max-[900px]/page:hidden">
                      <svg className="inline text-ink-off" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m10 6 6 6-6 6" />
                      </svg>
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        </div>
      )}
    </div>
  );
}
