"use client";

import Link from "next/link";
import { useState } from "react";

import { PillButton } from "@/components/ui/pill-button";
import { QuantityStepper } from "@/components/ui/quantity-stepper";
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
      <Link href="/cart" className="link-draw inline-flex items-center font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11">
        View cart
      </Link>
    </>
  );
}

// The quantity stepper and the Add to cart button on a product page (Public-v2-Shopping, "Product"): a 56 px stepper and a 56 px pill, and
// the problem, if there is one, in amber beside them. For a product that is out of stock the pill is grey with a cross, and says why. The
// cart keeps only which product and how many: the price on the page is for reading, and the real price is worked out by the API when the
// cart is priced (rule R7).
export function AddToCart({ product }: { product: Product }) {
  const [quantity, setQuantity] = useState(1);
  const [outcome, setOutcome] = useState<AddOutcome | null>(null);

  if (!product.inStock) {
    return (
      <div className="flex flex-wrap items-center gap-3.5">
        <PillButton disabled crossed>
          Out of stock
        </PillButton>
        <span className="max-w-[260px] text-[15px] leading-[23px] text-ink-3">
          We are out of this one. Ask on WhatsApp and we will tell you when it is back.
        </span>
      </div>
    );
  }

  function add() {
    setOutcome(addFromProductPage(browserCartStore(), browserCartUi(), product, quantity));
  }

  return (
    <div className="flex flex-wrap items-center gap-3.5">
      <QuantityStepper value={quantity} onChange={setQuantity} label={product.name} size="large" />
      <PillButton onClick={add}>Add to cart</PillButton>
      <p role="status" aria-live="polite" className="max-w-[260px] text-[15px] leading-[23px] text-amber empty:hidden">
        {outcome ? <AddAnswer outcome={outcome} /> : null}
      </p>
    </div>
  );
}
