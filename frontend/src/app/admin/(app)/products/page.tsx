import type { Metadata } from "next";
import Link from "next/link";

import { primaryButton } from "@/components/button-styles";
import { SavedNotice } from "@/components/form-controls";
import { LoadError } from "@/components/load-error";
import { ProductPlate } from "@/components/product-plate";
import { SwitchButton } from "@/components/switch-button";
import { loadAdminProducts } from "@/lib/admin-load";
import { formatPrice } from "@/lib/money";

export const metadata: Metadata = { title: "Products" };

// Six columns as designed. Below 900px the Category column is dropped (the category moves under the name), so the
// switches stay on screen on a tablet instead of needing a sideways scroll.
const ROW =
  "grid grid-cols-[58px_minmax(0,1.8fr)_0.9fr_0.8fr_0.8fr] items-center gap-[14px] px-[18px] min-[900px]:grid-cols-[58px_1.8fr_1.1fr_0.9fr_0.8fr_0.8fr]";

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const [result, params] = await Promise.all([loadAdminProducts(), searchParams]);

  return (
    <div>
      {params.saved === "1" ? <SavedNotice>Product saved</SavedNotice> : null}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-[13px] text-espresso-900/60">
          {result.status === "ready" ? `${result.products.length} ${result.products.length === 1 ? "product" : "products"}` : ""}
        </div>
        <Link href="/admin/products/new" className={`${primaryButton} min-h-[42px] px-5 tracking-[0.14em]`}>
          New product
        </Link>
      </div>

      {result.status !== "ready" ? (
        <LoadError title="We could not load the products.">Check your connection and try again.</LoadError>
      ) : result.products.length === 0 ? (
        <p className="mt-[22px] text-[14px] text-espresso-900/60">There are no products yet. Add the first one.</p>
      ) : (
        <div className="mt-[22px] overflow-x-auto rounded-md border border-hairline">
          <div>
            <div className={`${ROW} border-b border-hairline py-3 text-[10px] uppercase tracking-[0.14em] text-espresso-900/50`}>
              <div />
              <div>Product</div>
              <div className="hidden min-[900px]:block">Category</div>
              <div>Price</div>
              <div>In stock</div>
              <div>Active</div>
            </div>
            {result.products.map((product) => (
              <div key={product.id} className={`${ROW} border-b border-espresso-900/8 py-3 text-[14px] last:border-b-0`}>
                <div className="w-11">
                  <ProductPlate product={product} decorative tilt={false} />
                </div>
                <Link href={`/admin/products/${product.id}`} className="min-w-0 text-espresso-900">
                  {product.name}
                  <div className="mt-[3px] text-[11px] text-espresso-900/50">
                    {product.sizeLabel}
                    {product.sizeLabel ? <span className="min-[900px]:hidden"> · </span> : null}
                    <span className="min-[900px]:hidden">{product.categoryName}</span>
                  </div>
                </Link>
                <div className="hidden text-[13px] text-espresso-900/70 min-[900px]:block">{product.categoryName}</div>
                <div>{formatPrice(product.price)}</div>
                <div>
                  <SwitchButton
                    label={`${product.name}: in stock`}
                    checked={product.inStock}
                    path={`/admin/products/${product.id}`}
                    field="inStock"
                  />
                </div>
                <div>
                  <SwitchButton
                    label={`${product.name}: active on the website`}
                    checked={product.active}
                    path={`/admin/products/${product.id}`}
                    field="active"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
