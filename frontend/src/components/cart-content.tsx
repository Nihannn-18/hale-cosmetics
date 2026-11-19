import Link from "next/link";

import { formButton, outlineButton, primaryButton } from "@/components/button-styles";
import { ProductPlate } from "@/components/product-plate";
import { QuantityStepper } from "@/components/quantity-stepper";
import type { Cart, CartLine } from "@/lib/cart";
import { formatPrice } from "@/lib/money";
import type { Quote, QuoteLine } from "@/lib/quote";
import type { QuoteState } from "@/lib/use-quote";

const COLUMNS =
  "grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] items-start gap-[clamp(28px,4vw,64px)]";
const BOX = "min-w-0 rounded-md border border-hairline p-6";
const BOX_LABEL = "text-[11px] uppercase tracking-[0.18em] text-espresso-900/68";

function Bar({ width, height = "h-[14px]" }: { width: string; height?: string }) {
  return <div aria-hidden="true" className={`shimmer ${height} ${width} rounded-[2px]`} />;
}

// The moment before the page has read the cart from the browser. It is not an empty cart: a person with a full cart
// must never see "Your cart is empty" flash up.
export function CartSkeleton() {
  return (
    <div role="status" aria-label="Loading your cart" className={COLUMNS}>
      <div className="min-w-0 border-t border-hairline">
        {[0, 1].map((row) => (
          <div key={row} className="flex items-start gap-[18px] border-b border-espresso-900/10 py-5">
            <div aria-hidden="true" className="shimmer size-[92px] flex-none rounded-sm" />
            <div className="min-w-0 flex-1">
              <Bar width="w-[60%]" height="h-[18px]" />
              <div className="mt-3">
                <Bar width="w-[35%]" height="h-[12px]" />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className={BOX}>
        <Bar width="w-[40%]" height="h-[11px]" />
        <div className="mt-[18px]">
          <Bar width="w-full" height="h-[15px]" />
        </div>
      </div>
    </div>
  );
}

export function EmptyCart() {
  return (
    <div className="rounded-md border border-hairline px-7 py-20 text-center">
      <div aria-hidden="true" className="mx-auto mb-[18px] size-[30px] rounded-full border border-espresso-900/25" />
      <p className="font-display text-[26px]">Your cart is empty</p>
      <p className="mt-2 text-[14px] text-espresso-900/68">Nothing added yet.</p>
      <Link href="/shop" className={`${primaryButton} mt-[22px]`}>
        Browse products
      </Link>
    </div>
  );
}

type LineProps = {
  line: CartLine;
  priced: QuoteLine | undefined;
  // "waiting": prices are on their way. "failed": they could not be had. "shown": use the quote line.
  pricing: "waiting" | "failed" | "shown";
  onQuantity: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
};

function Line({ line, priced, pricing, onQuantity, onRemove }: LineProps) {
  const name = priced?.productName ?? line.product.name;
  const unavailable = priced?.available === false;
  const unit = priced?.unitPrice ? formatPrice(priced.unitPrice) : null;
  const detail = [line.product.sizeLabel, unit].filter(Boolean).join(" · ");

  return (
    <li className="flex items-start gap-[18px] border-b border-espresso-900/10 py-5">
      <div className="w-[92px] flex-none overflow-hidden rounded-sm">
        <ProductPlate product={line.product} decorative tilt={false} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-display text-[20px]">{name}</div>
        {unavailable ? (
          <div className="mt-1 text-[12px] text-clay-700">Not available right now</div>
        ) : detail ? (
          <div className="mt-1 text-[12px] text-espresso-900/68">{detail}</div>
        ) : pricing === "waiting" ? (
          <div className="mt-2">
            <Bar width="w-[40%]" height="h-[12px]" />
          </div>
        ) : null}
        <div className="mt-3 flex items-center gap-[14px]">
          <QuantityStepper
            size="small"
            label={name}
            min={0}
            value={line.quantity}
            onChange={(next) => onQuantity(line.product.id, next)}
          />
          <button
            type="button"
            aria-label={`Remove ${name} from your cart`}
            onClick={() => onRemove(line.product.id)}
            className="inline-flex items-center border-b border-espresso-900/20 text-[12px] pointer-coarse:min-h-11 pointer-coarse:min-w-11 text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900"
          >
            Remove
          </button>
        </div>
      </div>
      <div className="whitespace-nowrap text-[16px]">
        {priced?.lineTotal && !unavailable ? (
          formatPrice(priced.lineTotal)
        ) : pricing === "waiting" ? (
          <Bar width="w-14" height="h-[16px]" />
        ) : pricing === "failed" ? (
          "—"
        ) : null}
      </div>
    </li>
  );
}

type CartContentProps = {
  cart: Cart;
  quote: QuoteState;
  onQuantity: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
  onRetry: () => void;
};

// The cart page: the lines on the left, the summary on the right. Every price and the subtotal are the API's answer
// (rule R7), shown as they came. The page adds nothing up.
export function CartContent({ cart, quote, onQuantity, onRemove, onRetry }: CartContentProps) {
  if (cart.lines.length === 0) return <EmptyCart />;

  const shown: Quote | null = quote.status === "ready" ? quote.quote : quote.status === "loading" ? quote.previous : null;
  const pricing: LineProps["pricing"] = shown ? "shown" : quote.status === "error" ? "failed" : "waiting";
  const canCheckout = quote.status === "ready" && quote.quote.canOrder;
  const hasUnavailable = quote.status === "ready" && !quote.quote.canOrder;

  return (
    <div className={COLUMNS} aria-busy={quote.status === "loading" ? true : undefined}>
      <ul className={`min-w-0 border-t border-hairline ${quote.status === "loading" && shown ? "opacity-60" : ""}`}>
        {cart.lines.map((line) => (
          <Line
            key={line.product.id}
            line={line}
            priced={shown?.items.find((item) => item.productId === line.product.id)}
            pricing={pricing}
            onQuantity={onQuantity}
            onRemove={onRemove}
          />
        ))}
      </ul>

      <div className={BOX}>
        <div className={BOX_LABEL}>Order summary</div>
        <div className="mt-[18px] flex justify-between text-[15px]">
          <span className="text-espresso-900/68">Subtotal</span>
          <span>{shown ? formatPrice(shown.subtotal) : pricing === "failed" ? "—" : <Bar width="w-16" />}</span>
        </div>
        <div className="mt-[10px] flex justify-between text-[15px]">
          <span className="text-espresso-900/68">Delivery</span>
          <span>Calculated next</span>
        </div>

        {quote.status === "error" ? (
          <div role="alert" className="mt-5 rounded-md border border-clay-500/40 bg-clay-500/5 p-4 text-[14px] text-espresso-900/68">
            <p>{quote.message}</p>
            <button type="button" onClick={onRetry} className={`${outlineButton} mt-3`}>
              Try again
            </button>
          </div>
        ) : null}
        {hasUnavailable ? (
          <p className="mt-5 text-[13px] text-clay-700">Remove the products that are not available to go on.</p>
        ) : null}

        {canCheckout ? (
          <Link href="/checkout" className={`${formButton} mt-[22px]`}>
            Checkout
          </Link>
        ) : (
          <button type="button" disabled className={`${formButton} mt-[22px]`}>
            Checkout
          </button>
        )}
      </div>
    </div>
  );
}
