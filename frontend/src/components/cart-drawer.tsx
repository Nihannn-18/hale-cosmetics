"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { formButton, outlineButton } from "@/components/button-styles";
import { ProductPlate } from "@/components/product-plate";
import { QuantityStepper } from "@/components/quantity-stepper";
import { EMPTY_CART, type Cart, type CartLine } from "@/lib/cart";
import { browserCartStore } from "@/lib/cart-store";
import { browserCartUi } from "@/lib/cart-ui";
import { DRAWER_MS, nextPhase, onScreen, slidIn, type DrawerPhase } from "@/lib/drawer-phase";
import { formatPrice } from "@/lib/money";
import type { Quote, QuoteLine } from "@/lib/quote";
import { useCart } from "@/lib/use-cart";
import { useCartUi } from "@/lib/use-cart-ui";
import { useQuote, type QuoteState } from "@/lib/use-quote";

// The design's cart drawer (Hale Landing.dc.html): "Your cart" and a close button, the lines, and under them the subtotal, a note
// that delivery is worked out at checkout, and a dark Checkout button. Every price is the API's answer (rule R7): the drawer asks
// POST /orders/quote for the cart and shows what comes back, and adds nothing up.

function Bar({ width, height = "h-[14px]" }: { width: string; height?: string }) {
  return <div aria-hidden="true" className={`shimmer ${height} ${width} rounded-[2px]`} />;
}

type PanelProps = {
  cart: Cart;
  quote: QuoteState;
  onClose: () => void;
  onQuantity: (productId: number, quantity: number) => void;
  onRetry: () => void;
};

export function DrawerLine({
  line,
  priced,
  pricing,
  onQuantity,
}: {
  line: CartLine;
  priced: QuoteLine | undefined;
  pricing: "waiting" | "failed" | "shown";
  onQuantity: (productId: number, quantity: number) => void;
}) {
  const name = priced?.productName ?? line.product.name;
  const unavailable = priced?.available === false;
  const unit = priced?.unitPrice ? formatPrice(priced.unitPrice) : null;
  const detail = [line.product.sizeLabel, unit].filter(Boolean).join(" · ");

  return (
    <li className="flex items-center gap-[14px] border-b border-espresso-900/10 py-4">
      <div className="w-16 flex-none overflow-hidden rounded-sm">
        <ProductPlate product={line.product} decorative tilt={false} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-display text-[18px]">{name}</div>
        {unavailable ? (
          <div className="mt-[3px] text-[12px] text-clay-700">Not available right now</div>
        ) : detail ? (
          <div className="mt-[3px] text-[12px] text-espresso-900/68">{detail}</div>
        ) : pricing === "waiting" ? (
          <div className="mt-2">
            <Bar width="w-[40%]" height="h-[12px]" />
          </div>
        ) : null}
        <div className="mt-[10px]">
          <QuantityStepper size="small" label={name} min={0} value={line.quantity} onChange={(next) => onQuantity(line.product.id, next)} />
        </div>
      </div>
      <div className="self-start whitespace-nowrap pt-[2px] text-[15px]">
        {priced?.lineTotal && !unavailable ? (
          formatPrice(priced.lineTotal)
        ) : pricing === "waiting" ? (
          <Bar width="w-12" height="h-[15px]" />
        ) : pricing === "failed" ? (
          "—"
        ) : null}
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
    <div className="flex h-full flex-col" aria-busy={quote.status === "loading" ? true : undefined}>
      <div className="flex items-center justify-between border-b border-hairline px-6 py-5">
        <h2 id="cart-drawer-title" className="text-[11px] font-normal uppercase tracking-[0.18em]">
          Your cart
        </h2>
        <button type="button" aria-label="Close cart" onClick={onClose} className="grid size-11 place-items-center">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
            <path d="M5.5 5.5l13 13" />
            <path d="M18.5 5.5l-13 13" />
          </svg>
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-2">
        {empty ? (
          <div className="px-2 py-[72px] text-center">
            <div aria-hidden="true" className="mx-auto mb-4 size-[30px] rounded-full border border-espresso-900/25" />
            <p className="font-display text-[22px]">Your cart is empty</p>
            <p className="mt-2 text-[13px] text-espresso-900/68">Add a serum to get started.</p>
          </div>
        ) : (
          <ul className={quote.status === "loading" && shown ? "opacity-60" : ""}>
            {cart.lines.map((line) => (
              <DrawerLine
                key={line.product.id}
                line={line}
                priced={shown?.items.find((item) => item.productId === line.product.id)}
                pricing={pricing}
                onQuantity={onQuantity}
              />
            ))}
          </ul>
        )}
      </div>

      {empty ? null : (
        <div className="border-t border-hairline px-6 pb-6 pt-5">
          <div className="flex justify-between text-[15px]">
            <span className="text-espresso-900/68">Subtotal</span>
            <span>{shown ? formatPrice(shown.subtotal) : pricing === "failed" ? "—" : <Bar width="w-16" />}</span>
          </div>
          <p className="mt-2 text-[12px] text-espresso-900/68">Delivery calculated at checkout.</p>

          {quote.status === "error" ? (
            <div role="alert" className="mt-4 rounded-md border border-clay-500/40 bg-clay-500/5 p-4 text-[14px] text-espresso-900/68">
              <p>{quote.message}</p>
              <button type="button" onClick={onRetry} className={`${outlineButton} mt-3`}>
                Try again
              </button>
            </div>
          ) : null}
          {hasUnavailable ? <p className="mt-4 text-[13px] text-clay-700">Remove the products that are not available to go on.</p> : null}

          {canCheckout ? (
            <Link href="/checkout" onClick={onClose} className={`${formButton} mt-4`}>
              Checkout
            </Link>
          ) : (
            <button type="button" disabled className={`${formButton} mt-4`}>
              Checkout
            </button>
          )}
        </div>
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
      className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 text-espresso-900 backdrop:bg-transparent"
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-espresso-900/30 transition-opacity duration-(--motion-slow) ease-hale motion-reduce:transition-none ${
          slidIn(phase) ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        className={`absolute inset-y-0 right-0 w-[min(420px,100%)] border-l border-hairline bg-ivory shadow-[0_12px_40px_rgb(42_36_32/0.1)] transition-transform duration-(--motion-slow) ease-hale motion-reduce:transition-none ${
          slidIn(phase) ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <DrawerContents onClose={close} />
      </div>
    </dialog>
  );
}
