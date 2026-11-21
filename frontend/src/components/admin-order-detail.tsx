import Link from "next/link";
import type { ReactNode } from "react";

import { OrderStepper } from "@/components/order-stepper";
import { fulfilmentWord, paymentWord, type AdminOrder } from "@/lib/admin-orders";
import { formatPrice } from "@/lib/money";
import { formatDate, trackSteps } from "@/lib/order-status";
import { formatLocalPhone } from "@/lib/phone";

const BACK_LINK =
  "text-[11px] uppercase tracking-[0.16em] text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900";
const LABEL = "text-[10px] uppercase tracking-[0.14em] text-espresso-900/68";

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className={LABEL}>{label}</dt>
      <dd className="mt-[6px] whitespace-pre-line text-[14px]">{children}</dd>
    </div>
  );
}

// The order screen of the dashboard design: who and when, the stepper, the lines and the totals. The design also shows a
// Discount line, but an order has no discount (only an invoice does), so it is not here. Its Create invoice button is one of the
// `actions` the page puts in. What the design lacks and the owner needs (the customer's phone, email and address, the notes) is under the stepper, and the
// buttons are whatever the page puts in `actions`. The totals are the API's own figures (rule R7), never added up here.
export function AdminOrderDetail({ order, actions }: { order: AdminOrder; actions: ReactNode }) {
  return (
    <div className="max-w-[980px]">
      <Link href="/admin/orders" className={BACK_LINK}>
        ← Orders
      </Link>

      <div className="mt-[18px] flex flex-wrap items-start justify-between gap-5">
        <div>
          <div className="font-mono text-[13px] text-espresso-900/68">{order.orderNo}</div>
          <h2 className="mt-2 font-display text-[34px] font-light">{order.customer.fullName}</h2>
          <div className="mt-2 text-[14px] text-espresso-900/68">
            {`Placed ${formatDate(order.createdAt)} · ${fulfilmentWord(order.fulfilmentType)} · ${paymentWord(order.paymentPreference)}`}
          </div>
        </div>
        <div>{actions}</div>
      </div>

      <OrderStepper steps={trackSteps(order)} size="owner" />

      <dl className="mt-8 grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-6 gap-y-5 border-t border-hairline pt-6">
        <Detail label="Phone">{formatLocalPhone(order.customer.phone)}</Detail>
        <Detail label="Email">{order.customer.email}</Detail>
        {order.deliveryAddress ? <Detail label="Delivery address">{order.deliveryAddress}</Detail> : null}
        {order.notes ? <Detail label="Notes">{order.notes}</Detail> : null}
      </dl>

      <table className="mt-8 w-full border-t border-hairline text-[14px]">
        <thead className="sr-only">
          <tr>
            <th>Item</th>
            <th>Quantity</th>
            <th>Unit price</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, index) => (
            <tr key={index} className="border-b border-espresso-900/8">
              <td className="min-w-0 py-[15px] pr-4">{item.productName}</td>
              <td className="w-[60px] py-[15px] text-right">{item.quantity}</td>
              <td className="w-[20%] py-[15px] text-right">{formatPrice(item.unitPrice)}</td>
              <td className="w-[20%] py-[15px] text-right">{formatPrice(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end py-[18px]">
        <div className="w-[260px]">
          <div className="flex justify-between py-[5px] text-[14px]">
            <span className="text-espresso-900/68">Subtotal</span>
            <span>{formatPrice(order.subtotal)}</span>
          </div>
          {order.fulfilmentType === "DELIVERY" ? (
            <div className="flex justify-between py-[5px] text-[14px]">
              <span className="text-espresso-900/68">Delivery fee</span>
              <span>{formatPrice(order.deliveryFee)}</span>
            </div>
          ) : null}
          <div className="my-2 h-px bg-espresso-900" />
          <div className="flex justify-between text-[17px]">
            <span className="font-display">Total</span>
            <span>{formatPrice(order.total)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
