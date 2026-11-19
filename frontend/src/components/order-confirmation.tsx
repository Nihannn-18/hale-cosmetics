import Link from "next/link";

import { primaryButton, textLink } from "@/components/button-styles";
import { StatusBadge } from "@/components/status-badge";
import type { OrderResponse } from "@/lib/orders";
import { formatLocalPhone } from "@/lib/phone";

function BankBox({ order }: { order: OrderResponse }) {
  const bank = order.bankTransferDetails;
  return (
    <div className="mt-[22px] rounded-md border border-champagne-100 bg-sand-75 px-6 py-[22px]">
      <div className="text-[11px] uppercase tracking-[0.18em] text-champagne-900">Bank transfer details</div>
      {bank ? (
        <p className="mt-[10px] text-[14px] leading-[1.9]">
          {bank.bank}
          <br />
          Account name: {bank.accountName}
          <br />
          Account no: {bank.accountNumber}
          <br />
          {bank.note}
        </p>
      ) : (
        <p className="mt-[10px] text-[14px] leading-[1.9]">We will give you the bank details when we call to confirm.</p>
      )}
    </div>
  );
}

// The page after an order is placed. Everything on it is what the API answered when the order was placed, including the
// bank details (which only come once the owner has set them up).
export function OrderConfirmation({ order }: { order: OrderResponse }) {
  const phone = formatLocalPhone(order.customerPhone);
  const when = order.fulfilmentType === "DELIVERY" ? "before dispatch" : "before it is ready";

  return (
    <div className="max-w-[720px]">
      <svg width="52" height="52" viewBox="0 0 52 52" fill="none" aria-hidden="true">
        <circle cx="26" cy="26" r="25" className="stroke-champagne-500" strokeWidth="1" />
        <path d="M15 27l8 8 15-16" className="stroke-champagne-500" strokeWidth="1.4" />
      </svg>
      <h1 className="mt-6 font-display text-[length:clamp(32px,4vw,50px)] font-light">Order placed</h1>
      <p className="mt-4 text-[16px] font-light leading-[1.8] text-espresso-900/74">
        We will call you on {phone} to confirm {when}. Keep your reference number.
      </p>

      <div className="mt-7 rounded-md border border-espresso-900/14 px-6 py-[22px]">
        <div className="text-[11px] uppercase tracking-[0.18em] text-espresso-900/68">Reference</div>
        <div className="mt-2 font-mono text-[22px]">{order.orderNo}</div>
        <div className="mt-[14px]">
          <StatusBadge status={order.status} variant="dot" />
        </div>
      </div>

      {order.paymentPreference === "BANK_TRANSFER" ? <BankBox order={order} /> : null}

      {/* Only the reference goes in the address, never the phone: the person types that on the track page. */}
      <div className="mt-7 flex flex-wrap gap-4">
        <Link href={`/track?ref=${encodeURIComponent(order.orderNo)}`} className={primaryButton}>
          Track this order
        </Link>
        <Link href="/shop" className={textLink}>
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
