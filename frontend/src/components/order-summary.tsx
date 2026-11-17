import Link from "next/link";

import { formButton } from "@/components/button-styles";
import type { Cart } from "@/lib/cart";
import { formatPrice } from "@/lib/money";
import type { Quote } from "@/lib/quote";
import type { QuoteState } from "@/lib/use-quote";

function Bar({ width }: { width: string }) {
  return <span aria-hidden="true" className={`shimmer inline-block h-[14px] ${width} rounded-[2px] align-middle`} />;
}

type OrderSummaryProps = {
  cart: Cart;
  quote: QuoteState;
  // "Delivery" or "Collection", and the payment choice in the words the person read.
  fulfilmentLabel: string;
  paymentLabel: string;
  // True while the order is being placed.
  busy: boolean;
  // Why the API refused the order, if it did.
  formError: string | undefined;
};

// The panel beside the checkout form: what is being bought, what it costs, and the Place order button. Every price and the
// total are the API's answer (rule R7), shown as they came. This adds nothing up.
export function OrderSummary({ cart, quote, fulfilmentLabel, paymentLabel, busy, formError }: OrderSummaryProps) {
  const shown: Quote | null = quote.status === "ready" ? quote.quote : quote.status === "loading" ? quote.previous : null;
  const failed = quote.status === "error";
  const canPlace = quote.status === "ready" && quote.quote.canOrder && !busy;
  const hasUnavailable = quote.status === "ready" && !quote.quote.canOrder;

  function value(text: string | null | undefined, bar: string) {
    return text ?? (failed ? "—" : <Bar width={bar} />);
  }

  return (
    <div
      className="min-w-0 rounded-md border border-hairline p-6 md:sticky md:top-30"
      aria-busy={quote.status === "loading" || busy ? true : undefined}
    >
      <div className="text-[11px] uppercase tracking-[0.18em] text-espresso-900/45">Order summary</div>

      <ul className={`mt-4 grid gap-3 ${quote.status === "loading" && shown ? "opacity-60" : ""}`}>
        {cart.lines.map((line) => {
          const priced = shown?.items.find((item) => item.productId === line.product.id);
          const name = priced?.productName ?? line.product.name;
          const unavailable = priced?.available === false;
          return (
            <li key={line.product.id} className="flex justify-between gap-[14px] text-[14px]">
              <span className="min-w-0 text-espresso-900/70">
                {line.quantity} × {name}
                {unavailable ? <span className="block text-[12px] text-clay-700">Not available right now</span> : null}
              </span>
              <span className="whitespace-nowrap">
                {unavailable ? "—" : value(priced?.lineTotal ? formatPrice(priced.lineTotal) : null, "w-14")}
              </span>
            </li>
          );
        })}
        <li className="flex justify-between gap-[14px] text-[14px]">
          <span className="text-espresso-900/70">{fulfilmentLabel}</span>
          <span className="whitespace-nowrap">
            {value(shown ? (shown.deliveryFee === "0.00" ? "Free" : formatPrice(shown.deliveryFee)) : null, "w-12")}
          </span>
        </li>
        <li className="flex justify-between gap-[14px] text-[14px]">
          <span className="text-espresso-900/70">Payment</span>
          <span className="text-right">{paymentLabel}</span>
        </li>
      </ul>

      <div className="my-4 h-px bg-hairline" />
      <div className="flex justify-between text-[18px]">
        <span className="font-display">Total</span>
        <span>{value(shown ? formatPrice(shown.total) : null, "w-20")}</span>
      </div>

      {quote.status === "error" ? (
        <p role="alert" className="mt-4 text-[13px] text-clay-700">
          {quote.message}
        </p>
      ) : null}
      {hasUnavailable ? (
        <p className="mt-4 text-[13px] text-clay-700">
          Remove the products that are not available to go on.{" "}
          <Link href="/cart" className="border-b border-clay-700/40">
            Back to your cart
          </Link>
        </p>
      ) : null}
      {formError ? (
        <p role="alert" className="mt-4 text-[14px] text-clay-700">
          {formError}
        </p>
      ) : null}

      <button type="submit" disabled={!canPlace} className={`${formButton} mt-5`}>
        Place order
      </button>
      <p className="mt-3 text-[12px] leading-[1.6] text-espresso-900/50">
        Totals come from the catalogue. We confirm your order by phone before dispatch.
      </p>
    </div>
  );
}
