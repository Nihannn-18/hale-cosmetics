import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

import { AddToCart } from "@/components/add-to-cart";
import { MorphArrival } from "@/components/morph-arrival";
import { ProductFrame } from "@/components/ui/product-frame";
import { RetryButton } from "@/components/ui/retry-button";
import { ErrorState } from "@/components/ui/states";
import { parseProductId } from "@/lib/catalogue";
import { business } from "@/lib/business";
import { formatPrice } from "@/lib/money";
import { loadProduct } from "@/lib/shop";

// The page and its metadata both need the product. cache() makes them share one request.
const productFor = cache(loadProduct);

const BACK_LINK = "link-draw inline-flex items-center gap-2 text-[16px] font-medium text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11";

export async function generateMetadata({ params }: PageProps<"/shop/[id]">): Promise<Metadata> {
  const id = parseProductId((await params).id);
  if (id === null) return {};

  const result = await productFor(id);
  if (result.status !== "ready") return {};

  return { title: result.product.name, description: result.product.description ?? undefined };
}

// The product page (Public-v2-Shopping, "Product"): the 3:4 picture on the left, which stays in view while the words scroll (below 900 px of
// the page it sits above them instead), and on the right the name, the size and category, the price, the owner's description and way
// of using it, then the quantity and Add to cart, and a way to ask on WhatsApp. A product that is not there, or not for sale any more,
// is the "We could not find that product" page (not-found.tsx).
export default async function ProductPage({ params }: PageProps<"/shop/[id]">) {
  const id = parseProductId((await params).id);
  if (id === null) notFound();

  const result = await productFor(id);
  if (result.status === "missing") notFound();

  const backToShop = (
    <Link href="/shop" className={BACK_LINK}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14.5 5.5 8 12l6.5 6.5" />
      </svg>
      Shop
    </Link>
  );

  if (result.status === "error") {
    return (
      <div className="font-ui">
        {backToShop}
        <div className="mt-6">
          <ErrorState page title="We could not load this product" retry={<RetryButton />}>
            Nothing was lost. Your cart is still here.
          </ErrorState>
        </div>
      </div>
    );
  }

  const { product } = result;
  const detail = [product.sizeLabel, product.categoryName].filter(Boolean).join(" · ");

  return (
    <div className="font-ui">
      <MorphArrival />
      {backToShop}
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-16 @max-[900px]/page:grid-cols-[minmax(0,1fr)] @max-[900px]/page:gap-8">
        <div className="sticky top-[104px] @max-[900px]/page:static">
          <ProductFrame
            name={product.name}
            size={product.sizeLabel}
            packaging={product.packagingType}
            imageUrl={product.imageUrl}
            imageAlt={product.imageAlt}
            outOfStock={!product.inStock}
            morph
          />
        </div>

        <div className="min-w-0">
          <h1 className="t-h2">{product.name}</h1>
          {detail ? <div className="mt-2.5 t-body text-ink-3">{detail}</div> : null}
          <div className="mt-[18px] text-[28px] font-medium leading-9">{formatPrice(product.price)}</div>

          {product.description ? <p className="mt-6 text-[18px] font-light leading-[29px] text-ink-2">{product.description}</p> : null}

          {product.howToUse ? (
            <div className="mt-7 border-t border-line-1 pt-6">
              <h2 className="text-[19px] font-semibold leading-[27px]">How to use</h2>
              <p className="mt-2.5 t-body text-ink-2">{product.howToUse}</p>
            </div>
          ) : null}

          <div className="mt-8 border-t border-line-1 pt-7">
            <AddToCart product={product} />
            <div className="mt-[22px]">
              <a
                href={business.whatsappUrl}
                className="link-draw inline-flex items-center gap-2.5 text-[16px] font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4.6 19.4 6 15.1A7.6 7.6 0 1 1 8.9 18Z" />
                </svg>
                {`Ask on WhatsApp — ${business.phone}`}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
