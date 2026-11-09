import { ProductGridSkeleton } from "@/components/product-grid";
import { ShopFilterBar } from "@/components/shop-filter-bar";

// Shown at once when someone navigates to the shop, while the server renders the page. It is the page's
// own loading state: the heading and the search stay, the chips arrive with the page, and the grid is a skeleton.
export default function ShopLoading() {
  return (
    <div>
      <h1 className="font-display text-[length:clamp(34px,4.4vw,56px)] font-light">All products</h1>
      <ShopFilterBar categories={[]} filters={{}} />
      <ProductGridSkeleton />
    </div>
  );
}
