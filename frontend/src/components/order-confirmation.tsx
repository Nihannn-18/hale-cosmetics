import Link from "next/link";

import { primaryButton } from "@/components/button-styles";
import type { OrderResponse } from "@/lib/orders";
import { formatLocalPhone } from "@/lib/phone";

function statusWord(status: string): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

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
        <div className="text-[11px] uppercase tracking-[0.18em] text-espresso-900/45">Reference</div>
        <div className="mt-2 font-mono text-[22px]">{order.orderNo}</div>
        <div className="mt-[14px] inline-flex h-[26px] items-center gap-[7px] rounded-[13px] border border-espresso-900/25 px-[11px] text-[10px] uppercase tracking-[0.12em] text-espresso-900/70">
          <span aria-hidden="true" className="size-[5px] rounded-full bg-espresso-900/40" />
          {statusWord(order.status)}
        </div>
      </div>

      {order.paymentPreference === "BANK_TRANSFER" ? <BankBox order={order} /> : null}

      {/* The design's main button here is "Track this order". The track page comes with the next pull request, so until
          then Continue shopping is the one action. */}
      <div className="mt-7">
        <Link href="/shop" className={primaryButton}>
          Continue shopping
        </Link>
      </div>
    </div>
  );
}
