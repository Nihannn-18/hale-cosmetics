import Link from "next/link";

import { ADD_BUTTON } from "@/components/admin-buttons";
import { FilterPill } from "@/components/ui/filter-pill";
import { ProductFrame } from "@/components/ui/product-frame";
import { Chip } from "@/components/ui/status-chip";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { matchesProductShow, photoChip, PRODUCT_FILTERS, productCounts, productsHref, shopChip, stockChip, type ProductShow } from "@/lib/admin-catalogue";
import type { AdminProduct } from "@/lib/admin-types";
import { formatPrice } from "@/lib/money";

// The title of an empty view: nothing at all in the catalogue, or nothing under this filter.
function emptyTitle(show: ProductShow | undefined): string {
  if (show === "live") return "Nothing is on the shop";
  if (show === "hidden") return "Nothing is hidden";
  if (show === "out") return "Nothing is out of stock";
  return "No products yet";
}

// The Products list of the dashboard (Admin-v2-Catalogue): the four filter pills with their counts and Add a product, then a card with the
// shared table where each row opens the product: the 40 px picture (the same product-group crop the shop uses in the cart), the name with its
// size, the category, the price, whether it is in stock, whether the shop shows it, whether it has the owner's photograph, a chevron. Below 900 px
// of the page the rows stack. The pills' counts are the API's own list counted, and are left out if the list ever holds only part of the
// catalogue. The board's "In stock" count is a chip: v1 keeps no stock counts, only whether a product is in stock. The note under the board's
// table is for the team (it describes the crop) and is not drawn.
export function AdminProductList({ products, show, whole }: { products: AdminProduct[]; show: ProductShow | undefined; whole: boolean }) {
  const counts = productCounts(products);
  const shown = products.filter((product) => matchesProductShow(product, show));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter products" className="flex flex-wrap gap-2">
          {PRODUCT_FILTERS.map((filter) => (
            <FilterPill
              key={filter.label}
              href={productsHref(filter.show)}
              selected={filter.show === show}
              count={whole ? counts[filter.show ?? "all"] : undefined}
            >
              {filter.label}
            </FilterPill>
          ))}
        </nav>
        <Link href="/admin/products/new" className={ADD_BUTTON}>
          Add a product
        </Link>
      </div>

      {shown.length === 0 ? (
        <div className="mt-4 rounded-card border border-line-1 bg-paper px-8 py-16 text-center">
          <div className="text-[17px] font-semibold">{emptyTitle(show)}</div>
          <div className="mt-2 text-[14px] text-ink-3">{show ? "Try another filter." : "Add the first one."}</div>
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-card border border-line-1 bg-paper">
          <Table className="text-[14px]!">
            <THead>
              <tr>
                <Th>Product</Th>
                <Th>Category</Th>
                <Th className="text-right">Price</Th>
                <Th>In stock</Th>
                <Th>On the shop</Th>
                <Th>Photo</Th>
                <Th>
                  <span className="sr-only">Open</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              {shown.map((product) => {
                const stock = stockChip(product);
                const shop = shopChip(product);
                const photo = photoChip(product);
                return (
                  <Tr key={product.id} className="relative cursor-pointer">
                    <Td>
                      <div className="flex items-center gap-3.5">
                        <ProductFrame
                          thumb={40}
                          name={product.name}
                          size={product.sizeLabel}
                          packaging={product.packagingType}
                          imageUrl={product.imageUrl}
                          imageAlt={product.imageAlt}
                          decorative
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/admin/products/${product.id}`}
                            className="font-medium focus-visible:focus-ring after:absolute after:inset-0 after:content-[''] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
                          >
                            {product.name}
                          </Link>
                          {product.sizeLabel ? <div className="text-[12px] text-ink-3">{product.sizeLabel}</div> : null}
                        </div>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-ink-2">{product.categoryName}</Td>
                    <Td className="whitespace-nowrap text-right">{formatPrice(product.price)}</Td>
                    <Td>
                      <Chip tone={stock.tone} size="sm">
                        {stock.word}
                      </Chip>
                    </Td>
                    <Td>
                      <Chip tone={shop.tone} size="sm">
                        {shop.word}
                      </Chip>
                    </Td>
                    <Td>
                      <Chip tone={photo.tone} size="sm">
                        {photo.word}
                      </Chip>
                    </Td>
                    <Td className="text-right @max-[900px]/page:hidden">
                      <svg className="inline text-ink-off" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m10 6 6 6-6 6" />
                      </svg>
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        </div>
      )}
    </div>
  );
}
