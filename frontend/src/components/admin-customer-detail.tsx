import Link from "next/link";
import type { ReactNode } from "react";

import { AdminCard } from "@/components/admin-card";
import { Chip, StatusChip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { awaitingNote, bookingName, consultationChip, consultationEffect, consultationRecordLine, historyNote, type Customer } from "@/lib/customers";
import { formatPrice } from "@/lib/money";
import { whatsAppLink } from "@/lib/order-actions";
import { bookingWhen } from "@/lib/my-appointments";
import { formatDate } from "@/lib/order-status";
import { formatLocalPhone } from "@/lib/phone";

function Tile({ label, figure, note }: { label: string; figure: number; note: string | null }) {
  return (
    <div className="rounded-card border border-line-1 bg-paper px-[18px] py-4">
      <div className="text-[12px] font-semibold text-ink-3">{label}</div>
      <div className="mt-2 text-[28px] font-light leading-8 tracking-[-0.02em]">{figure}</div>
      {note ? <div className="mt-1 text-[13px] text-ink-3">{note}</div> : null}
    </div>
  );
}

// A note under a card's list that holds only the newest of many.
function Note({ children }: { children: ReactNode }) {
  return <p className="border-t border-line-soft px-[18px] py-3 text-[12px] text-ink-3">{children}</p>;
}

// One customer (Admin-v2-Billing, "Customer detail"): a way back, the name with how to reach them and Message on WhatsApp; the Orders and
// Appointments figures; on the left their orders, on the right their appointments and the consultation on record. Each row opens its order
// or appointment (the board's do not, but the owner will want to). A customer with a long history shows the newest fifty and says so. Every
// figure is the API's own (rule R7). Left out because the API does not send them: the money the orders add up to, the Unpaid and Last seen
// tiles, and the first order's date (the line says since when the record exists), and the address, which each order carries.
export function AdminCustomerDetail({ customer }: { customer: Customer }) {
  const contact = [formatLocalPhone(customer.phone), customer.email, `on record since ${formatDate(customer.createdAt)}`].filter(Boolean).join(" · ");
  const whatsApp = whatsAppLink(customer.phone, customer.fullName);
  const brief = { eligible: customer.eligibility.eligible, reason: customer.eligibility.reason ?? undefined };
  const chip = consultationChip(brief);
  const recordLine = consultationRecordLine(customer.eligibility, customer.appointments);
  const notes = customer.eligibility.decidingRecord?.notes;
  const ordersNote = historyNote(customer.orders.length, customer.orderCount, "orders");
  const appointmentsNote = historyNote(customer.appointments.length, customer.bookingCount, "appointments");

  return (
    <div>
      <Link href="/admin/customers" className="link-draw inline-flex items-center gap-[7px] text-[14px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 6 8 12l6 6" />
        </svg>
        Customers
      </Link>

      <div className="mt-3.5 flex flex-wrap items-end justify-between gap-3.5">
        <div>
          <h2 className="text-[26px] font-semibold leading-[34px] tracking-[-0.01em]">{customer.fullName}</h2>
          <div className="mt-[5px] text-[14px] text-ink-3">{contact}</div>
        </div>
        {whatsApp ? (
          <a
            href={whatsApp}
            target="_blank"
            rel="noopener noreferrer"
            className="press inline-flex h-action items-center gap-[9px] rounded-pill border border-ink bg-paper px-[18px] text-[14px] font-medium text-ink focus-visible:focus-ring"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 18.5 6.2 15A7.5 7.5 0 1 1 9 17.8z" />
            </svg>
            Message on WhatsApp
          </a>
        ) : null}
      </div>

      <div className="mt-5 grid grid-cols-4 gap-3.5 @max-[1240px]/page:grid-cols-3 @max-[560px]/page:grid-cols-2">
        <Tile label="Orders" figure={customer.orderCount} note={null} />
        <Tile label="Appointments" figure={customer.bookingCount} note={awaitingNote(customer.appointments, customer.bookingCount)} />
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] items-start gap-5 @max-[900px]/page:grid-cols-1">
        <AdminCard title="Orders" className="min-w-0 overflow-hidden">
          {customer.orders.length === 0 ? (
            <div className="px-[18px] py-8 text-center text-[14px] text-ink-3">No orders yet.</div>
          ) : (
            <Table className="text-[14px]!">
              <THead>
                <tr>
                  <Th>Reference</Th>
                  <Th>Placed</Th>
                  <Th className="text-right">Total</Th>
                  <Th>Status</Th>
                </tr>
              </THead>
              <TBody>
                {customer.orders.map((order) => (
                  <Tr key={order.id} className="relative cursor-pointer">
                    <Td className="whitespace-nowrap font-ref text-[13px]">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className="focus-visible:focus-ring after:absolute after:inset-0 after:content-[''] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                      >
                        {order.orderNo}
                      </Link>
                    </Td>
                    <Td className="whitespace-nowrap text-ink-3">{formatDate(order.createdAt)}</Td>
                    <Td className="whitespace-nowrap text-right">{formatPrice(order.total)}</Td>
                    <Td>
                      <StatusChip kind="order" status={order.status} size="sm" />
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          )}
          {ordersNote ? <Note>{ordersNote}</Note> : null}
        </AdminCard>

        <div className="flex min-w-0 flex-col gap-5">
          <AdminCard title="Appointments">
            {customer.appointments.length === 0 ? (
              <div className="px-[18px] py-8 text-center text-[14px] text-ink-3">No appointments yet.</div>
            ) : (
              <ul className="py-1.5">
                {customer.appointments.map((booking) => (
                  <li key={booking.id} className="relative flex items-center gap-3 px-[18px] py-[11px] hover:bg-paper-2">
                    <Link
                      href={`/admin/appointments/${booking.id}`}
                      className="flex-none font-ref text-[12px] text-ink-3 focus-visible:focus-ring after:absolute after:inset-0 after:content-[''] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                    >
                      {booking.refNo}
                    </Link>
                    <span className="min-w-0 flex-1 text-[14px]">
                      {bookingName(booking)} <span className="text-ink-3">· {bookingWhen(booking)}</span>
                    </span>
                    <span className="flex-none">
                      <StatusChip kind="appointment" status={booking.status} size="sm" />
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {appointmentsNote ? <Note>{appointmentsNote}</Note> : null}
          </AdminCard>

          <AdminCard title="Consultation on record">
            <div className="px-[18px] py-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <Chip tone={chip.tone} size="lg">
                  {chip.word}
                </Chip>
                {recordLine ? <span className="font-ref text-[13px] text-ink-3">{recordLine}</span> : null}
              </div>
              <div className="mt-3 text-[14px] leading-[22px] text-ink-2">{consultationEffect(brief)}</div>
              {notes ? <div className="mt-3 whitespace-pre-line rounded-card bg-paper-3 px-3.5 py-3 text-[13px] leading-5 text-ink-2">{notes}</div> : null}
            </div>
          </AdminCard>
        </div>
      </div>
    </div>
  );
}
