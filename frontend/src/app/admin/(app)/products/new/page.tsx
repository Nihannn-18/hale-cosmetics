import type { Metadata } from "next";

import { LoadError } from "@/components/load-error";
import { ProductForm } from "@/components/product-form";
import { loadAdminCategories } from "@/lib/admin-load";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  const categories = await loadAdminCategories();

  if (categories.status !== "ready") {
    return <LoadError title="We could not load the categories.">Check your connection and try again.</LoadError>;
  }
  return <ProductForm categories={categories.categories} />;
}
