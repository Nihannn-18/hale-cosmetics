import { PillButton } from "@/components/ui/pill-button";
import { ProductFrame } from "@/components/ui/product-frame";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { EmptyState, Skeleton } from "@/components/ui/states";
import { TextLink } from "@/components/ui/text-link";
import type { Cart, CartLine } from "@/lib/cart";
import { formatPrice } from "@/lib/money";
import type { Quote, QuoteLine } from "@/lib/quote";
import type { QuoteState } from "@/lib/use-quote";

// The cart page of the v2 design (Public-v2-Shopping, "Cart page"): the lines on the left, in a list ruled above and below each one, and
// the summary on the right (below the lines under 900 px of the page). Every price and the subtotal are the API's answer (rule R7), shown
// as they came: the page adds nothing up.
const COLUMNS =
  "grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start gap-14 @max-[900px]/page:grid-cols-[minmax(0,1fr)] @max-[900px]/page:gap-8";

// The moment before the page has read the cart from the browser. It is not an empty cart: a person with a full cart must never see
// the empty state flash up.
export function CartSkeleton() {
  return (
    <div role="status" aria-label="Loading your cart" className={COLUMNS}>
      <div aria-hidden="true" className="min-w-0 border-t border-line-1">
        {[0, 1].map((row) => (
          <div key={row} className="flex items-start gap-5 border-b border-line-1 px-2 py-6">
            <Skeleton block className="size-16 flex-none" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-[18px] w-3/5" />
              <Skeleton className="mt-2.5 h-3.5 w-[35%]" />
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="rounded-card bg-paper-3 p-7">
        <Skeleton className="h-[19px] w-2/5" />
        <Skeleton className="mt-[18px] h-[17px] w-full" />
      </div>
    </div>
  );
}

// The empty cart is the whole page (the design's "Add a serum to get started."), with a way to the shop.
export function EmptyCart() {
  return (
    <EmptyState tall title="Add a serum to get started." action={{ href: "/shop", label: "Shop skincare", button: true }} />
  );
}

type LineProps = {
  line: CartLine;
  priced: QuoteLine | undefined;
  // "waiting": prices are on their way. "failed": they could not be had. "shown": use the quote line.
  pricing: "waiting" | "failed" | "shown";
  onQuantity: (productId: number, quantity: number) => void;
};

function Line({ line, priced, pricing, onQuantity }: LineProps) {
  const name = priced?.productName ?? line.product.name;
  const unavailable = priced?.available === false;
  const unit = priced?.unitPrice ? `${formatPrice(priced.unitPrice)} each` : null;
  const detail = [line.product.sizeLabel, unit].filter(Boolean).join(" · ");

  return (
    <li className="flex items-start gap-5 border-b border-line-1 px-2 py-6 transition-colors duration-(--t-state) ease-linear hover:bg-paper-glint">
      <span className={`flex-none ${unavailable ? "opacity-50" : ""}`}>
        <ProductFrame
          thumb={64}
          name={line.product.name}
          size={line.product.sizeLabel}
          packaging={line.product.packagingType}
          imageUrl={line.product.imageUrl}
          imageAlt={line.product.imageAlt}
          decorative
        />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[18px] font-medium">{name}</div>
        {detail ? <div className="mt-0.5 t-small text-ink-3">{detail}</div> : pricing === "waiting" ? <Skeleton className="mt-2 h-3.5 w-2/5" /> : null}
        {unavailable ? (
          <span className="mt-2 inline-flex h-[26px] items-center rounded-pill bg-amber-tint px-3 text-[12px] font-semibold text-amber">
            No longer available
          </span>
        ) : null}
      </div>
      <div className="flex flex-none flex-col items-end gap-2.5">
        <QuantityStepper size="cart" label={name} min={0} value={line.quantity} onChange={(next) => onQuantity(line.product.id, next)} />
        <span className="text-[17px] font-medium">
          {priced?.lineTotal && !unavailable ? formatPrice(priced.lineTotal) : pricing === "waiting" ? <Skeleton className="h-4 w-14" /> : pricing === "failed" ? "—" : null}
        </span>
      </div>
    </li>
  );
}

// "One item is no longer available. Kojic Soap has been taken off the shop. Remove it to carry on to checkout." The names are the
// ones the API could not price, or the cart's own when it has no name for them.
export function unavailableNotice(names: string[]): { lead: string; rest: string } {
  if (names.length === 1) {
    return { lead: "One item is no longer available.", rest: `${names[0]} has been taken off the shop. Remove it to carry on to checkout.` };
  }
  const last = names[names.length - 1];
  return {
    lead: `${names.length} items are no longer available.`,
    rest: `${names.slice(0, -1).join(", ")} and ${last} have been taken off the shop. Remove them to carry on to checkout.`,
  };
}

type CartContentProps = {
  cart: Cart;
  quote: QuoteState;
  onQuantity: (productId: number, quantity: number) => void;
  onRetry: () => void;
};

export function CartContent({ cart, quote, onQuantity, onRetry }: CartContentProps) {
  if (cart.lines.length === 0) return <EmptyCart />;

  const shown: Quote | null = quote.status === "ready" ? quote.quote : quote.status === "loading" ? quote.previous : null;
  const pricing: LineProps["pricing"] = shown ? "shown" : quote.status === "error" ? "failed" : "waiting";
  const canCheckout = quote.status === "ready" && quote.quote.canOrder;
  const gone =
    quote.status === "ready" && !quote.quote.canOrder
      ? cart.lines
          .filter((line) => quote.quote.items.find((item) => item.productId === line.product.id)?.available === false)
          .map((line) => quote.quote.items.find((item) => item.productId === line.product.id)?.productName ?? line.product.name)
      : [];
  const notice = gone.length > 0 ? unavailableNotice(gone) : null;

  return (
    <div className={COLUMNS} aria-busy={quote.status === "loading" ? true : undefined}>
      <div className="min-w-0">
        {notice ? (
          <div role="alert" className="animate-rise mb-5 rounded-panel border border-amber bg-amber-tint px-[18px] py-4 text-[15px] leading-[23px] text-ink-2">
            <strong className="font-semibold text-ink">{notice.lead}</strong> {notice.rest}
          </div>
        ) : null}
        {quote.status === "error" ? (
          <div role="alert" className="animate-rise mb-5 rounded-panel border border-clay bg-clay-tint px-[18px] py-4 text-[15px] leading-[23px] text-ink-2">
            <strong className="font-semibold text-clay">Prices could not load.</strong> Nothing has been lost. Try again in a moment; checkout is held
            until the prices are back.{" "}
            <button type="button" onClick={onRetry} className="link-draw inline-flex items-center font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11">
              Try again
            </button>
          </div>
        ) : null}
        <ul className={`border-t border-line-1 ${quote.status === "loading" && shown ? "opacity-60" : ""}`}>
          {cart.lines.map((line) => (
            <Line
              key={line.product.id}
              line={line}
              priced={shown?.items.find((item) => item.productId === line.product.id)}
              pricing={pricing}
              onQuantity={onQuantity}
            />
          ))}
        </ul>
      </div>

      <aside className="rounded-card bg-paper-3 p-7">
        <h2 className="text-[19px] font-semibold leading-[27px]">Summary</h2>
        <div className="mt-[18px] flex justify-between text-[17px]">
          <span className="text-ink-2">Subtotal</span>
          <span className="font-semibold">{shown ? formatPrice(shown.subtotal) : pricing === "failed" ? "—" : <Skeleton className="h-[17px] w-16" />}</span>
        </div>
        <div className="mt-2.5 t-small text-ink-3">Delivery calculated at checkout.</div>
        <div className="mt-[22px]">
          {canCheckout ? (
            <PillButton href="/checkout" fullWidth>
              Checkout
            </PillButton>
          ) : (
            <PillButton disabled fullWidth>
              Checkout
            </PillButton>
          )}
        </div>
        <div className="mt-[18px]">
          <TextLink href="/shop">Keep shopping</TextLink>
        </div>
      </aside>
    </div>
  );
}
