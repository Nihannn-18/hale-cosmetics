import type { Metadata } from "next";

import { AdminLoadError } from "@/components/admin-load-error";
import { AdminProductList } from "@/components/admin-product-list";
import { FlashNotice } from "@/components/flash-notice";
import { isWholeList, parseProductShow, savedNotice } from "@/lib/admin-catalogue";
import { loadAdminProducts } from "@/lib/admin-load";

export const metadata: Metadata = { title: "Products" };

// The owner's products: every one, active or not, in the four views the board draws (?show=live, hidden or out), each opening its form. The
// catalogue is small, so one page of up to 100 holds all of it, and the pills' counts are only drawn while that stays true.
export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  const [result, params] = await Promise.all([loadAdminProducts(), searchParams]);
  if (result.status !== "ready") return <AdminLoadError title="We could not load the products" />;

  const notice = savedNotice("Product", params.saved);
  return (
    <>
      {notice ? <FlashNotice message={notice} /> : null}
      <AdminProductList products={result.products} show={parseProductShow(params.show)} whole={isWholeList(result.totalItems, result.products.length)} />
    </>
  );
}
