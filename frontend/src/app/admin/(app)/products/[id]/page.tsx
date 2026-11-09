import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { LoadError } from "@/components/load-error";
import { ProductForm } from "@/components/product-form";
import { loadAdminCategories, loadAdminProduct } from "@/lib/admin-load";
import { parseProductId } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  const id = parseProductId((await params).id);
  if (id === null) notFound();

  const [product, categories] = await Promise.all([loadAdminProduct(id), loadAdminCategories()]);
  if (product.status === "missing") notFound();
  if (product.status !== "ready" || categories.status !== "ready") {
    return <LoadError title="We could not load this product.">Check your connection and try again.</LoadError>;
  }
  return <ProductForm categories={categories.categories} product={product.product} />;
}
