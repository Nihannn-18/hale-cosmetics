"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { primaryButtonWide, textLink } from "@/components/button-styles";
import { QuantityStepper } from "@/components/quantity-stepper";
import { MAX_LINES, MAX_QUANTITY_PER_PRODUCT, type AddOutcome } from "@/lib/cart";
import { browserCartStore } from "@/lib/cart-store";
import { browserCartUi } from "@/lib/cart-ui";
import { addFromProductPage } from "@/lib/add-and-announce";
import type { Product } from "@/lib/catalogue";

// What the person is told beside the button when an add did not simply work. A product that went in is answered by the notice at
// the top right ("Added to cart — ..."), as the design does, and nothing is written here for it (so it is not announced twice).
// The two problems stay beside the button, where the person is looking.
export function AddAnswer({ outcome }: { outcome: AddOutcome }) {
  if (outcome === "added") return null;
  if (outcome === "full") {
    return <>Your cart is full ({MAX_LINES} different products). Remove one to add this.</>;
  }
  return (
    <>
      {`Your cart now has the most you can order of this product (${MAX_QUANTITY_PER_PRODUCT}).`}{" "}
      <Link href="/cart" className={`${textLink} min-h-0 px-0 normal-case tracking-normal`}>
        View cart
      </Link>
    </>
  );
}

// The quantity stepper and the Add to cart button on a product page. The cart keeps only which product and how many: the
// price on the page is for reading, and the real price is worked out by the API when the cart is priced (rule R7).
export function AddToCart({ product, children }: { product: Product; children?: ReactNode }) {
  const [quantity, setQuantity] = useState(1);
  const [outcome, setOutcome] = useState<AddOutcome | null>(null);

  if (!product.inStock) {
    return (
      <div className="flex flex-wrap items-center gap-[14px]">
        <button type="button" disabled className={primaryButtonWide}>
          Out of stock
        </button>
        {children}
      </div>
    );
  }

  function add() {
    setOutcome(addFromProductPage(browserCartStore(), browserCartUi(), product, quantity));
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-[14px]">
        <QuantityStepper value={quantity} onChange={setQuantity} label={product.name} />
        <button type="button" onClick={add} className={primaryButtonWide}>
          Add to cart
        </button>
        {children}
      </div>
      <p role="status" aria-live="polite" className="mt-3 min-h-6 text-[14px] text-espresso-900/68">
        {outcome ? <AddAnswer outcome={outcome} /> : null}
      </p>
    </div>
  );
}
