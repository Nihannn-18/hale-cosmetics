"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";

import { ProductFrame } from "@/components/ui/product-frame";
import { addAndAnnounce } from "@/lib/add-and-announce";
import { browserCartStore } from "@/lib/cart-store";
import { browserCartUi } from "@/lib/cart-ui";
import type { Product } from "@/lib/catalogue";
import { formatPrice } from "@/lib/money";
import { canMorph, startMorphNavigation } from "@/lib/view-transition";

// A card of the shop (Public-v2-Shopping, "Shop"): the 3:4 picture and the name open the product, and an "Add to cart" bar slides up over
// the bottom of the picture (always there on a touch screen, which cannot hover), unless the product is out of stock, which the picture
// says in glass instead. The card lifts 4 px and its picture zooms 1.03 on hover. The picture's link is a second way to the same page for a
// mouse and is not a stop for the keyboard or a screen reader: the name is the link. The bar is clipped to the picture, so waiting below
// it, it never covers the name. The part without hooks, so it can be tested.
export function ShopCardView({
  product,
  morphing,
  onAdd,
  onOpen,
}: {
  product: Product;
  // This is the card whose picture is about to travel to the product page.
  morphing: boolean;
  onAdd: () => void;
  onOpen: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const href = `/shop/${product.id}`;
  const detail = [product.sizeLabel, product.categoryName].filter(Boolean).join(" · ");

  return (
    <li className="min-w-0">
      <article className="group/card overflow-hidden rounded-card bg-paper shadow-[0_4px_14px_rgba(17,17,17,0.06)] transition-[translate,box-shadow] duration-(--t-move) ease-hale hover:-translate-y-1 hover:shadow-elev-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
        <div className="relative overflow-hidden">
          <Link href={href} onClick={onOpen} tabIndex={-1} aria-hidden="true" className="block">
            <ProductFrame
              name={product.name}
              size={product.sizeLabel}
              packaging={product.packagingType}
              imageUrl={product.imageUrl}
              imageAlt={product.imageAlt}
              outOfStock={!product.inStock}
              decorative
              morph={morphing}
            />
          </Link>
          {product.inStock ? (
            <button
              type="button"
              aria-label={`Add to cart: ${product.name}`}
              onClick={onAdd}
              className="absolute inset-x-0 bottom-0 z-[2] flex h-12 translate-y-[110%] items-center justify-center bg-ink-2 text-[16px] font-medium text-paper transition-transform duration-(--t-move) ease-hale focus-visible:translate-y-0 focus-visible:focus-ring group-hover/card:translate-y-0 group-focus-within/card:translate-y-0 pointer-coarse:translate-y-0 motion-reduce:transition-none"
            >
              Add to cart
            </button>
          ) : null}
        </div>
        <div className="px-[18px] pb-5 pt-4">
          <Link
            href={href}
            onClick={onOpen}
            className="link-draw text-[19px] font-medium leading-[27px] text-ink focus-visible:focus-ring pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
          >
            {product.name}
          </Link>
          {detail ? <div className="mt-[3px] t-small text-ink-3">{detail}</div> : null}
          <div className="mt-2 text-[18px] font-medium leading-[26px] text-ink">{formatPrice(product.price)}</div>
        </div>
      </article>
    </li>
  );
}

export function ShopCard({ product }: { product: Product }) {
  const router = useRouter();
  const [morphing, setMorphing] = useState(false);

  // An ordinary click morphs the picture into the product page's; anything else (a new tab, reduced motion, a browser without View
  // Transitions) just follows the link.
  function open(event: MouseEvent<HTMLAnchorElement>) {
    const document_ = window.document as Document & { startViewTransition?: (update: () => Promise<void>) => unknown };
    const environment = {
      hasViewTransitions: typeof document_.startViewTransition === "function",
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    };
    if (event.defaultPrevented || !canMorph(environment, event)) return;

    event.preventDefault();
    startMorphNavigation(
      {
        push: (href) => router.push(href),
        startViewTransition: (update) => document_.startViewTransition!(update),
        // The class has to be on the picture before the browser takes its picture of this page.
        beforeSnapshot: () => flushSync(() => setMorphing(true)),
      },
      event.currentTarget.getAttribute("href") ?? `/shop/${product.id}`,
    );
  }

  return <ShopCardView product={product} morphing={morphing} onAdd={() => addAndAnnounce(browserCartStore(), browserCartUi(), product, 1)} onOpen={open} />;
}
