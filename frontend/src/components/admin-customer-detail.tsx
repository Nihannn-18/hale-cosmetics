import Link from "next/link";
import type { ReactNode } from "react";

import { EligibilityChip } from "@/components/eligibility-chip";
import { appointmentStatusWord, appointmentTone } from "@/lib/booking";
import { bookingName, bookingWhen, consultationChip, eligibilityLine, historyNote, type Customer } from "@/lib/customers";
import { formatPrice } from "@/lib/money";
import { formatDate } from "@/lib/order-status";
import { formatLocalPhone } from "@/lib/phone";

const BACK_LINK =
  "text-[11px] uppercase tracking-[0.16em] text-espresso-900/55 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-700";
const SECTION = "border-b border-espresso-900/12 pb-3 text-[11px] uppercase tracking-[0.18em] text-espresso-900/45";
const ROW =
  "flex justify-between gap-[14px] border-b border-espresso-900/8 py-[14px] text-[14px] transition-colors duration-(--motion-micro) ease-hale hover:bg-sand-50";

// A booking's status takes the colour of the design's list: Requested gold, Completed green, Cancelled clay.
const STATUS_TONE = { pending: "text-champagne-900", good: "text-forest-700", bad: "text-clay-700" } as const;

function Section({ title, note, empty, children }: { title: string; note: string | null; empty: string | null; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className={SECTION}>{title}</div>
      {empty ? <p className="mt-4 text-[14px] text-espresso-900/60">{empty}</p> : children}
      {note ? <p className="mt-3 text-[12px] text-espresso-900/55">{note}</p> : null}
    </div>
  );
}

// The customer screen of the dashboard design: the name, a line of contact details, the eligibility chip, then Orders and Bookings
// side by side. Each row opens its order or appointment (the design's rows do not, but the owner will want to). A customer who has
// been ordering for years shows only the newest fifty, and says so. Every figure is the API's own (rule R7).
export function AdminCustomerDetail({ customer }: { customer: Customer }) {
  const contact = [formatLocalPhone(customer.phone), customer.email, customer.address].filter(Boolean).join(" · ");
  const chip = consultationChip({ eligible: customer.eligibility.eligible, reason: customer.eligibility.reason ?? undefined });

  return (
    <div className="max-w-[920px]">
      <Link href="/admin/customers" className={BACK_LINK}>
        ← Customers
      </Link>
      <h2 className="mt-4 font-display text-[34px] font-light">{customer.fullName}</h2>
      <div className="mt-2 text-[14px] text-espresso-900/62">{contact}</div>
      <div className="mt-5">
        <EligibilityChip text={eligibilityLine(customer.eligibility)} tone={chip.tone} size="line" />
      </div>

      <div className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-8">
        <Section
          title="Orders"
          note={historyNote(customer.orders.length, customer.orderCount, "orders")}
          empty={customer.orders.length === 0 ? "No orders yet." : null}
        >
          {customer.orders.map((order) => (
            <Link key={order.id} href={`/admin/orders/${order.id}`} className={ROW}>
              <div className="font-mono text-[12px]">{order.orderNo}</div>
              <div className="text-espresso-900/60">{formatDate(order.createdAt)}</div>
              <div>{formatPrice(order.total)}</div>
            </Link>
          ))}
        </Section>

        <Section
          title="Bookings"
          note={historyNote(customer.appointments.length, customer.bookingCount, "bookings")}
          empty={customer.appointments.length === 0 ? "No bookings yet." : null}
        >
          {customer.appointments.map((booking) => (
            <Link key={booking.id} href={`/admin/appointments/${booking.id}`} className={ROW}>
              <div className="min-w-0">{bookingName(booking)}</div>
              <div className="text-espresso-900/60">{bookingWhen(booking)}</div>
              <div className={`text-[12px] ${STATUS_TONE[appointmentTone(booking.status)]}`}>{appointmentStatusWord(booking.status)}</div>
            </Link>
          ))}
        </Section>
      </div>
    </div>
  );
}
