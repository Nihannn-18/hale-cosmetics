import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { AddToCart } from "@/components/add-to-cart";
import { LoadError } from "@/components/load-error";
import { ProductPlate } from "@/components/product-plate";
import { textLink } from "@/components/button-styles";
import { parseProductId } from "@/lib/catalogue";
import { business } from "@/lib/business";
import { formatPrice } from "@/lib/money";
import { loadProduct } from "@/lib/shop";

// The page and its metadata both need the product. cache() makes them share one request.
const productFor = cache(loadProduct);

const BACK_LINK =
  "inline-flex items-center pointer-coarse:min-h-11 text-label uppercase text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900";

export async function generateMetadata({ params }: PageProps<"/shop/[id]">): Promise<Metadata> {
  const id = parseProductId((await params).id);
  if (id === null) return {};

  const result = await productFor(id);
  if (result.status !== "ready") return {};

  return { title: result.product.name, description: result.product.description ?? undefined };
}

export default async function ProductPage({ params }: PageProps<"/shop/[id]">) {
  const id = parseProductId((await params).id);
  if (id === null) notFound();

  const result = await productFor(id);
  if (result.status === "missing") notFound();

  const backToShop = (
    <Link href="/shop" className={BACK_LINK}>
      ← Back to shop
    </Link>
  );

  if (result.status === "error") {
    return (
      <div>
        {backToShop}
        <LoadError title="We could not load this product.">Check your connection and try again.</LoadError>
      </div>
    );
  }

  const { product } = result;

  return (
    <div>
      {backToShop}
      <div className="mt-[26px] grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] items-start gap-[clamp(28px,4vw,72px)]">
        <div className="min-w-0 overflow-hidden rounded-md">
          <ProductPlate product={product} tilt={false} />
        </div>

        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.22em] text-espresso-900/68">{product.categoryName}</p>
          <h1 className="mt-[14px] font-display text-[length:clamp(32px,4vw,50px)] font-light leading-[1.08]">
            {product.name}
          </h1>

          <div className="mt-[18px] flex flex-wrap items-baseline gap-x-[18px] gap-y-2">
            <div className="text-[24px]">{formatPrice(product.price)}</div>
            {product.sizeLabel ? <div className="text-[13px] text-espresso-900/68">{product.sizeLabel}</div> : null}
            <div
              className={`inline-flex h-[26px] items-center gap-[7px] rounded-[13px] border px-[11px] text-[10px] uppercase tracking-[0.12em] ${
                product.inStock
                  ? "border-forest-500/40 bg-forest-500/8 text-forest-700"
                  : "border-espresso-900/25 text-espresso-900/68"
              }`}
            >
              <span
                aria-hidden="true"
                className={`size-[5px] rounded-full ${product.inStock ? "bg-forest-500" : "bg-espresso-900/40"}`}
              />
              {product.inStock ? "In stock" : "Out of stock"}
            </div>
          </div>

          {product.description ? (
            <p className="mt-[22px] max-w-[48ch] text-[16px] font-light leading-[1.8] text-espresso-900/74">
              {product.description}
            </p>
          ) : null}

          {product.howToUse ? (
            <div className="mt-7 border-t border-hairline pt-[18px]">
              <h2 className="text-label uppercase text-espresso-900/68">How to use</h2>
              <p className="mt-[10px] max-w-[48ch] text-[15px] leading-[1.8] text-espresso-900/74">{product.howToUse}</p>
            </div>
          ) : null}

          <div className="mt-[30px]">
            <AddToCart product={product}>
              <a href={business.whatsappUrl} className={textLink}>
                Ask on WhatsApp
              </a>
            </AddToCart>
          </div>
          <p className="mt-4 text-[12px] text-espresso-900/68">
            Price comes from the catalogue and cannot be changed at checkout.
          </p>
        </div>
      </div>
    </div>
  );
}
