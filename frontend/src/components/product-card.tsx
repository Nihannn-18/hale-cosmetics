import Link from "next/link";

import { ProductPlate } from "@/components/product-plate";
import type { Product } from "@/lib/catalogue";
import { formatPrice } from "@/lib/money";

// One product in the shop grid. The whole card is one link, so there is one tab stop per product and the
// hover and keyboard-focus effects (the "View product" bar and the gold rule under the name) share a trigger.
export function ProductCard({ product }: { product: Product }) {
  const detail = [product.sizeLabel, product.categoryName].filter(Boolean).join(" · ");

  return (
    <Link href={`/shop/${product.id}`} className="group block min-w-0">
      <div className="relative overflow-hidden rounded-sm">
        <ProductPlate product={product} decorative />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 grid min-h-11 translate-y-full place-items-center border-t border-hairline bg-ivory/96 text-label uppercase transition-transform duration-(--motion-base) ease-hale group-hover:translate-y-0 group-focus-visible:translate-y-0 motion-reduce:transition-none"
        >
          View product
        </span>
      </div>
      <div className="mt-[14px] flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <div className="relative inline-block pb-[3px] font-display text-[20px]">
            {product.name}
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-0 h-px w-0 bg-champagne-500 transition-[width] duration-(--motion-base) ease-hale group-hover:w-full group-focus-visible:w-full motion-reduce:transition-none"
            />
          </div>
          <div className="mt-[5px] text-[12px] text-espresso-900/55">{detail}</div>
        </div>
        <div className="text-right">
          <div className="whitespace-nowrap text-[15px]">{formatPrice(product.price)}</div>
          {product.inStock ? null : <div className="mt-1 text-[11px] text-espresso-600">Out of stock</div>}
        </div>
      </div>
    </Link>
  );
}
