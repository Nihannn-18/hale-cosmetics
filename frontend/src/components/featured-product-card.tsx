"use client";

import Link from "next/link";

import { AnimatedPrice } from "@/components/animated-price";
import { ProductPlate } from "@/components/product-plate";
import { addAndAnnounce } from "@/lib/add-and-announce";
import { browserCartStore } from "@/lib/cart-store";
import { browserCartUi } from "@/lib/cart-ui";
import type { Product } from "@/lib/catalogue";

// A card of the landing page's "From the shop" (Hale Landing.dc.html): the picture and the name open the product, and a bar slides
// up over the bottom of the picture with "Add to cart". The button is its own control beside the links, because a button cannot be
// inside a link. The picture's link is a second way to the same page for a mouse and is not a stop for the keyboard or a screen
// reader: the name is the link. On a touch screen, which cannot hover, the bar is always there.
export function FeaturedProductCardView({ product, onAdd }: { product: Product; onAdd: () => void }) {
  const detail = [product.sizeLabel, product.categoryName].filter(Boolean).join(" · ");
  const href = `/shop/${product.id}`;

  return (
    <div className="group/card min-w-0">
      <div className="relative overflow-hidden rounded-sm">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="block">
          <ProductPlate product={product} decorative />
        </Link>
        <div className="absolute inset-x-0 bottom-0 translate-y-full border-t border-hairline bg-ivory/96 transition-transform duration-350 ease-hale group-focus-within/card:translate-y-0 group-hover/card:translate-y-0 pointer-coarse:translate-y-0 motion-reduce:transition-none">
          <button
            type="button"
            aria-label={`Add to cart: ${product.name}`}
            onClick={onAdd}
            className="min-h-[46px] w-full text-label uppercase transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900"
          >
            Add to cart
          </button>
        </div>
      </div>
      <div className="mt-[15px] flex items-baseline justify-between gap-[14px]">
        <Link href={href} className="min-w-0">
          <span className="relative inline-block pb-[3px] font-display text-[20px]">
            {product.name}
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-px w-0 bg-champagne-500 transition-[width] duration-(--motion-base) ease-hale group-hover/card:w-full group-focus-within/card:w-full motion-reduce:transition-none"
            />
          </span>
          <span className="mt-[5px] block text-[12px] text-espresso-900/68">{detail}</span>
        </Link>
        <AnimatedPrice price={product.price} className="whitespace-nowrap text-[15px]" />
      </div>
    </div>
  );
}

export function FeaturedProductCard({ product }: { product: Product }) {
  return <FeaturedProductCardView product={product} onAdd={() => addAndAnnounce(browserCartStore(), browserCartUi(), product, 1)} />;
}
