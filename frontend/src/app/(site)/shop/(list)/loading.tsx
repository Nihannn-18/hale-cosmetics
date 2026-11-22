import { ProductGridSkeleton } from "@/components/product-grid";
import { ShopCategories, ShopSearch } from "@/components/shop-filter-bar";

// Shown at once when someone navigates to the shop, while the server renders the page. It is the page's own loading state: the heading and
// the search stay, the pills arrive with the page, and the grid is a skeleton.
export default function ShopLoading() {
  return (
    <div className="font-ui">
      <h1 className="t-h1">Shop</h1>
      <p className="mt-3.5 max-w-[520px] text-[17px] font-light leading-[27px] text-ink-2">
        Skincare for everyday use. Delivery or collection, and payment by cash or bank transfer.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        <ShopSearch filters={{}} />
      </div>
      <ShopCategories categories={[]} filters={{}} />
      <ProductGridSkeleton />
    </div>
  );
}
