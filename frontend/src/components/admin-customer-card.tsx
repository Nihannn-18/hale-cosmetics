import Link from "next/link";
import type { ReactNode } from "react";

import { AdminCard } from "@/components/admin-card";
import { SIDE_BUTTON } from "@/components/admin-buttons";
import { formatLocalPhone } from "@/lib/phone";

// The customer's card on an appointment or an order (Admin-v2-Core): the name, the phone as the owner dials it and the email, what the page
// adds under them (an order's address), a pre-filled WhatsApp chat in a new tab (the website sends the customer nothing, so this is how the
// owner tells them) and a way to the customer. No chat is offered for a phone it cannot build one for, because a wrong number would open a
// chat with a stranger. The board's chips ("3 bookings", "12 orders") are not drawn: neither the appointment nor the order carries them.
export function AdminCustomerCard({
  title,
  customer,
  whatsApp,
  children,
}: {
  title: string;
  customer: { id: number; fullName: string; phone: string; email: string };
  whatsApp: string | null;
  children?: ReactNode;
}) {
  return (
    <AdminCard title={title}>
      <div className="px-[18px] py-4">
        <div className="text-[17px] font-medium">{customer.fullName}</div>
        <div className="mt-1.5 text-[14px] leading-[22px] text-ink-2">
          {formatLocalPhone(customer.phone)}
          <br />
          {customer.email}
        </div>
        {children}
        {whatsApp ? (
          <a href={whatsApp} target="_blank" rel="noopener noreferrer" className={`${SIDE_BUTTON} mt-4 border-ink`}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 18.5 6.2 15A7.5 7.5 0 1 1 9 17.8z" />
            </svg>
            Message on WhatsApp
          </a>
        ) : null}
        <Link href={`/admin/customers/${customer.id}`} className={`${SIDE_BUTTON} mt-2.5 border-line-1 hover:border-ink`}>
          Open the customer
        </Link>
      </div>
    </AdminCard>
  );
}
