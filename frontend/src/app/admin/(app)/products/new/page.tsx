import type { Metadata } from "next";

import { AdminLoadError } from "@/components/admin-load-error";
import { ProductForm } from "@/components/product-form";
import { loadAdminCategories } from "@/lib/admin-load";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  const categories = await loadAdminCategories();

  if (categories.status !== "ready") {
    return <AdminLoadError title="We could not load the categories" />;
  }
  return <ProductForm categories={categories.categories} />;
}
