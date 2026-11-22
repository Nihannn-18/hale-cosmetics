"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { PillButton } from "@/components/ui/pill-button";
import { ProductFrame } from "@/components/ui/product-frame";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
import { RetryButtonView } from "@/components/ui/retry-button";
import { Skeleton } from "@/components/ui/states";
import { EMPTY_CART, type Cart, type CartLine } from "@/lib/cart";
import { browserCartStore } from "@/lib/cart-store";
import { browserCartUi } from "@/lib/cart-ui";
import { DRAWER_MS, nextPhase, onScreen, slidIn, type DrawerPhase } from "@/lib/drawer-phase";
import { formatPrice } from "@/lib/money";
import type { Quote, QuoteLine } from "@/lib/quote";
import { useCart } from "@/lib/use-cart";
import { useCartUi } from "@/lib/use-cart-ui";
import { useQuote, type QuoteState } from "@/lib/use-quote";

// The cart drawer of the v2 design (Public-v2-Shopping, "Cart drawer"): a glass panel in from the right, "Your cart" and a close button,
// the lines, and under them the subtotal, a note that delivery is worked out at checkout, and a Checkout button. Every price is the API's
// answer (rule R7): the drawer asks POST /orders/quote for the cart and shows what comes back, and adds nothing up. Each line is a 64 px
// picture, the name and size, a small stepper that can take the line out by going down to nothing, and the line's total.

type PanelProps = {
  cart: Cart;
  quote: QuoteState;
  onClose: () => void;
  onQuantity: (productId: number, quantity: number) => void;
  onRetry: () => void;
};

const BAG = (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 8h14l-1.1 12.1a2 2 0 0 1-2 1.9H8.1a2 2 0 0 1-2-1.9Z" />
    <path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" />
  </svg>
);

export function DrawerLine({
  line,
  index = 0,
  priced,
  pricing,
  onQuantity,
}: {
  line: CartLine;
  // Its place in the drawer, so the lines come in one after another.
  index?: number;
  priced: QuoteLine | undefined;
  pricing: "waiting" | "failed" | "shown";
  onQuantity: (productId: number, quantity: number) => void;
}) {
  const name = priced?.productName ?? line.product.name;
  const unavailable = priced?.available === false;

  return (
    <li style={{ "--line": index } as CSSProperties} className="drawer-line flex items-start gap-3.5 border-b border-line-1 pb-4 [&:not(:first-child)]:pt-4">
      <div className="size-16 flex-none">
        <ProductFrame
          thumb={64}
          name={line.product.name}
          size={line.product.sizeLabel}
          packaging={line.product.packagingType}
          imageUrl={line.product.imageUrl}
          imageAlt={line.product.imageAlt}
          decorative
        />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[16px] font-medium">{name}</div>
        {unavailable ? (
          <div className="mt-0.5 t-small text-clay">Not available right now</div>
        ) : line.product.sizeLabel ? (
          <div className="t-small text-ink-3">{line.product.sizeLabel}</div>
        ) : null}
        <div className="mt-2 flex items-center justify-between gap-2.5">
          <QuantityStepper size="compact" label={name} min={0} value={line.quantity} onChange={(next) => onQuantity(line.product.id, next)} />
          <div className="whitespace-nowrap text-[15px] font-medium">
            {priced?.lineTotal && !unavailable ? (
              formatPrice(priced.lineTotal)
            ) : pricing === "waiting" ? (
              <Skeleton className="h-[15px] w-12" />
            ) : pricing === "failed" ? (
              "—"
            ) : null}
          </div>
        </div>
      </div>
    </li>
  );
}

// What is inside the drawer: the part without hooks, so it can be tested by calling it.
export function CartDrawerPanel({ cart, quote, onClose, onQuantity, onRetry }: PanelProps) {
  const empty = cart.lines.length === 0;
  const shown: Quote | null = quote.status === "ready" ? quote.quote : quote.status === "loading" ? quote.previous : null;
  const pricing = shown ? "shown" : quote.status === "error" ? "failed" : "waiting";
  const canCheckout = quote.status === "ready" && quote.quote.canOrder;
  const hasUnavailable = quote.status === "ready" && !quote.quote.canOrder;

  return (
    <div className="flex h-full flex-col p-6" aria-busy={quote.status === "loading" ? true : undefined}>
      <div className="flex items-center justify-between">
        <h2 id="cart-drawer-title" className="text-[20px] font-semibold leading-7">
          Your cart
        </h2>
        <button
          type="button"
          aria-label="Close the cart"
          onClick={onClose}
          className="press -mr-2 grid size-11 place-items-center rounded-pill text-ink focus-visible:focus-ring"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6 18 18" />
            <path d="M18 6 6 18" />
          </svg>
        </button>
      </div>

      {empty ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3.5 text-center">
          <span className="inline-flex size-[60px] items-center justify-center rounded-pill bg-paper-3 text-ink-3">{BAG}</span>
          <div className="text-[17px] font-medium">Add a serum to get started.</div>
          <Link
            href="/shop"
            onClick={onClose}
            className="press inline-flex h-12 items-center rounded-pill border border-ink bg-paper px-[22px] text-[16px] font-medium text-ink focus-visible:focus-ring"
          >
            Shop skincare
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-[18px] min-h-0 flex-1 overflow-y-auto">
            <ul className={quote.status === "loading" && shown ? "opacity-60" : ""}>
              {cart.lines.map((line, index) => (
                <DrawerLine
                  key={line.product.id}
                  line={line}
                  index={index}
                  priced={shown?.items.find((item) => item.productId === line.product.id)}
                  pricing={pricing}
                  onQuantity={onQuantity}
                />
              ))}
            </ul>
          </div>

          <div className="pt-1.5">
            <div className="flex items-center justify-between text-[16px]">
              <span className="text-ink-3">Subtotal</span>
              <span className={quote.status === "error" ? "font-semibold text-clay" : "font-semibold"}>
                {shown ? formatPrice(shown.subtotal) : pricing === "failed" ? "—" : <Skeleton className="h-[18px] w-[88px]" />}
              </span>
            </div>
            <p className="mt-1.5 t-small text-ink-3">Delivery calculated at checkout.</p>

            {quote.status === "error" ? (
              <div role="alert" className="mt-3 rounded-panel bg-clay-tint px-3.5 py-3 t-small text-clay">
                <p>Prices could not load. Your items are safe; try again in a moment.</p>
                <div className="mt-2.5">
                  <RetryButtonView pending={false} onClick={onRetry} />
                </div>
              </div>
            ) : null}
            {hasUnavailable ? <p className="mt-3 t-small text-clay">Remove the products that are not available to go on.</p> : null}

            <div className="mt-4">
              {canCheckout ? (
                <PillButton href="/checkout" onClick={onClose} fullWidth>
                  Checkout
                </PillButton>
              ) : (
                <PillButton disabled fullWidth>
                  Checkout
                </PillButton>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// The prices are only asked for while the drawer is on the page, so a closed drawer never makes a request.
function DrawerContents({ onClose }: { onClose: () => void }) {
  const cart = useCart();
  // Fulfilment does not change the products' prices or the subtotal, and the delivery fee is not shown here, so the cheaper
  // collection quote is the one asked for.
  const { state, retry } = useQuote(cart, "COLLECTION");

  return (
    <CartDrawerPanel
      cart={cart ?? EMPTY_CART}
      quote={state}
      onClose={onClose}
      onQuantity={(productId, quantity) => browserCartStore().setQuantity(productId, quantity)}
      onRetry={retry}
    />
  );
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

// The drawer for the whole site, opened by the header's bag. A native <dialog>, like the phone menu: the browser keeps the
// keyboard inside it, Escape closes it, and the page behind it cannot be used. The panel slides in from the right and out again
// (450 ms; at once when the person asks for reduced motion).
export function CartDrawer() {
  const { open } = useCartUi();
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const [phase, setPhase] = useState<DrawerPhase>("closed");

  // Follow the store: a change of "open" moves the phase. (Done while drawing, the way React asks for a value that follows another.)
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    setPhase((current) => nextPhase(current, open ? "open" : "close"));
  }

  // The dialog goes on the browser's top layer as it opens. A frame later it is slid into place; that frame is what lets the
  // slide be seen.
  useEffect(() => {
    if (phase !== "opening") return;
    dialog.current?.showModal();
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setPhase((current) => nextPhase(current, "entered")));
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [phase]);

  // After sliding out, the dialog is closed (the browser then gives the keyboard back to the bag that opened it) and removed.
  useEffect(() => {
    if (phase !== "closing") return;
    const wait = window.matchMedia(REDUCED_MOTION).matches ? 0 : DRAWER_MS;
    const timer = setTimeout(() => {
      dialog.current?.close();
      setPhase((current) => nextPhase(current, "left"));
    }, wait);
    return () => clearTimeout(timer);
  }, [phase]);

  // A move to another page (Checkout, a link in the notice) closes it.
  useEffect(() => {
    browserCartUi().closeDrawer();
  }, [pathname]);

  if (!onScreen(phase)) return null;

  const close = () => browserCartUi().closeDrawer();

  return (
    <dialog
      ref={dialog}
      aria-labelledby="cart-drawer-title"
      // Escape asks the store to close, so the slide out is seen, instead of the browser closing it on the spot.
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 font-ui text-ink backdrop:bg-transparent"
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-ink/34 transition-opacity duration-(--motion-slow) ease-inout motion-reduce:transition-none ${
          slidIn(phase) ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        className={`glass-dialog absolute inset-y-0 right-0 w-[min(360px,88%)] rounded-none border-y-0 border-r-0 transition-transform duration-(--motion-slow) ease-inout motion-reduce:transition-none ${
          slidIn(phase) ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <DrawerContents onClose={close} />
      </div>
    </dialog>
  );
}
