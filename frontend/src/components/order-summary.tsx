import Link from "next/link";

import { PillButton } from "@/components/ui/pill-button";
import { Skeleton } from "@/components/ui/states";
import type { Cart } from "@/lib/cart";
import { formatPrice } from "@/lib/money";
import type { Quote } from "@/lib/quote";
import type { QuoteState } from "@/lib/use-quote";

type OrderSummaryProps = {
  cart: Cart;
  quote: QuoteState;
  // True while the order is being placed.
  busy: boolean;
  // Why the API refused the order, if it did.
  formError: string | undefined;
};

// The summary beside the checkout form (Public-v2-Shopping, "Checkout"): what is being bought, what it costs, and the Place order button. Every
// price and the total are the API's answer (rule R7), shown as they came. This adds nothing up. It stays in view while the form scrolls
// (under 900 px of the page it sits below the form instead).
export function OrderSummary({ cart, quote, busy, formError }: OrderSummaryProps) {
  const shown: Quote | null = quote.status === "ready" ? quote.quote : quote.status === "loading" ? quote.previous : null;
  const failed = quote.status === "error";
  const canPlace = quote.status === "ready" && quote.quote.canOrder;
  const hasUnavailable = quote.status === "ready" && !quote.quote.canOrder;

  function value(text: string | null | undefined, bar: string) {
    return text ?? (failed ? "—" : <Skeleton className={`h-3.5 ${bar}`} />);
  }

  return (
    <aside
      aria-busy={quote.status === "loading" || busy ? true : undefined}
      className="sticky top-[104px] rounded-card bg-paper-3 p-7 @max-[900px]/page:static"
    >
      <h2 className="text-[19px] font-semibold leading-[27px]">Your order</h2>

      <ul className={`mt-[18px] ${quote.status === "loading" && shown ? "opacity-60" : ""}`}>
        {cart.lines.map((line) => {
          const priced = shown?.items.find((item) => item.productId === line.product.id);
          const name = priced?.productName ?? line.product.name;
          const unavailable = priced?.available === false;
          return (
            <li key={line.product.id} className="flex justify-between gap-4 py-2.5 text-[15px] leading-[23px]">
              <span className="min-w-0 text-ink-2">
                {line.quantity} × {name}
                {unavailable ? <span className="block text-[13px] text-clay">No longer available</span> : null}
              </span>
              <span className="whitespace-nowrap font-medium">
                {unavailable ? "—" : value(priced?.lineTotal ? formatPrice(priced.lineTotal) : null, "w-14")}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="mt-3.5 flex justify-between border-t border-line-1 pt-4 text-[15px]">
        <span className="text-ink-3">Subtotal</span>
        <span>{value(shown ? formatPrice(shown.subtotal) : null, "w-16")}</span>
      </div>
      <div className="mt-2 flex justify-between text-[15px]">
        <span className="text-ink-3">Delivery</span>
        <span>{value(shown ? (shown.deliveryFee === "0.00" ? "No delivery fee" : formatPrice(shown.deliveryFee)) : null, "w-12")}</span>
      </div>
      <div className="mt-3.5 flex justify-between border-t border-line-1 pt-3.5 text-[20px] font-semibold">
        <span>Total</span>
        <span>{value(shown ? formatPrice(shown.total) : null, "w-20")}</span>
      </div>
      <div className="mt-3 text-[13px] leading-5 text-ink-3">Every amount here is worked out by the server, never by this page.</div>

      {quote.status === "error" ? (
        <p role="alert" className="animate-rise mt-[18px] rounded-panel border border-clay bg-clay-tint px-4 py-3.5 t-small text-ink-2">
          {quote.message}
        </p>
      ) : null}
      {hasUnavailable ? (
        <p className="animate-rise mt-[18px] rounded-panel border border-amber bg-amber-tint px-4 py-3.5 t-small text-ink-2">
          Remove the products that are not available to go on.{" "}
          <Link href="/cart" className="link-draw inline-flex items-center font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11">
            Back to your cart
          </Link>
        </p>
      ) : null}
      {formError ? (
        <p role="alert" className="animate-rise mt-[18px] rounded-panel border border-clay bg-clay-tint px-4 py-3.5 t-small text-ink-2">
          {formError}
        </p>
      ) : null}

      <div className="mt-5">
        <PillButton type="submit" fullWidth loading={busy} disabled={!canPlace && !busy}>
          {busy ? "Placing your order" : "Place order"}
        </PillButton>
      </div>
    </aside>
  );
}
