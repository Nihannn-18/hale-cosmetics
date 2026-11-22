"use client";

import Link from "next/link";

import { AnimatedPrice } from "@/components/animated-price";
import { ProductFrame } from "@/components/ui/product-frame";
import { addAndAnnounce } from "@/lib/add-and-announce";
import { browserCartStore } from "@/lib/cart-store";
import { browserCartUi } from "@/lib/cart-ui";
import type { Product } from "@/lib/catalogue";

// A card of the landing page's "From the shop" (Public-v2-Landing-1440): the picture and the name open the product, and a bar slides up
// over the bottom of the picture with "Add to cart". The button is its own control beside the links, because a button cannot be inside
// a link. The picture's link is a second way to the same page for a mouse and is not a stop for the keyboard or a screen reader: the
// name is the link. The card lifts 4 px and its picture zooms 1.03 on hover; on a touch screen, which cannot hover, the bar is always
// there. The picture is the product's own photograph in the 3:4 frame, or its plate.
export function FeaturedProductCardView({ product, onAdd }: { product: Product; onAdd: () => void }) {
  const detail = [product.sizeLabel, product.categoryName].filter(Boolean).join(" · ");
  const href = `/shop/${product.id}`;

  return (
    <li className="w-[328px] flex-none snap-start">
      <article className="group/card overflow-hidden rounded-card bg-paper shadow-[0_4px_14px_rgba(17,17,17,0.06)] transition-[translate,box-shadow] duration-(--t-move) ease-hale hover:-translate-y-1 hover:shadow-elev-2 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
        <div className="relative overflow-hidden">
          <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
            <ProductFrame
              name={product.name}
              size={product.sizeLabel}
              packaging={product.packagingType}
              imageUrl={product.imageUrl}
              imageAlt={product.imageAlt}
              decorative
            />
          </Link>
          <button
            type="button"
            aria-label={`Add to cart: ${product.name}`}
            onClick={onAdd}
            className="absolute inset-x-0 bottom-0 flex h-[11%] min-h-12 translate-y-[110%] items-center justify-center bg-ink-2 text-[16px] font-medium text-paper transition-transform duration-(--t-move) ease-hale focus-visible:translate-y-0 focus-visible:focus-ring group-hover/card:translate-y-0 group-focus-within/card:translate-y-0 pointer-coarse:translate-y-0"
          >
            Add to cart
          </button>
        </div>
        <div className="px-[22px] pb-6 pt-5">
          <Link href={href} className="block text-[22px] font-medium leading-[30px] text-ink focus-visible:focus-ring pointer-coarse:flex pointer-coarse:min-h-11 pointer-coarse:items-center">
            {product.name}
          </Link>
          {detail ? <div className="mt-0.5 t-small text-ink-3">{detail}</div> : null}
          <AnimatedPrice price={product.price} className="mt-2 text-[18px] font-medium leading-[26px]" />
        </div>
      </article>
    </li>
  );
}

export function FeaturedProductCard({ product }: { product: Product }) {
  return <FeaturedProductCardView product={product} onAdd={() => addAndAnnounce(browserCartStore(), browserCartUi(), product, 1)} />;
}
