import { z } from "zod";

import { KIND_OPTIONS, PACKAGING_OPTIONS, type AdminProduct, type AdminService } from "@/lib/admin-types";
import type { PackagingType, ServiceKind } from "@/lib/catalogue";

// What the owner's product and service forms check before sending. The API checks everything again and its
// answer always wins. Select values arrive as text, so numbers are checked as text and turned into numbers
// only when the request is made.

const PRICE = /^\d{1,10}(\.\d{1,2})?$/;
const PRICE_MESSAGE = "Enter the price in rupees, for example 2000 or 1750.50.";

const isPackaging = (value: string) => PACKAGING_OPTIONS.some((option) => option.value === value);
const isKind = (value: string) => KIND_OPTIONS.some((option) => option.value === value);

export const productFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the product name.").max(150, "Use 150 characters or fewer."),
  sizeLabel: z.string().trim().max(50, "Use 50 characters or fewer."),
  categoryId: z.string().min(1, "Choose a category."),
  packagingType: z.string().refine(isPackaging, "Choose how it is packaged."),
  price: z.string().trim().regex(PRICE, PRICE_MESSAGE),
  description: z.string().trim().max(4000, "Use 4000 characters or fewer."),
  howToUse: z.string().trim().max(4000, "Use 4000 characters or fewer."),
  inStock: z.boolean(),
  active: z.boolean(),
  // Checked by the form, not here: it is only needed when a photo has been chosen.
  photoAlt: z.string().trim().max(200, "Use 200 characters or fewer."),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

export function productFormDefaults(product?: AdminProduct): ProductFormValues {
  return {
    name: product?.name ?? "",
    sizeLabel: product?.sizeLabel ?? "",
    categoryId: product ? String(product.categoryId) : "",
    packagingType: product?.packagingType ?? "",
    price: product?.price ?? "",
    description: product?.description ?? "",
    howToUse: product?.howToUse ?? "",
    inStock: product?.inStock ?? true,
    active: product?.active ?? true,
    photoAlt: product?.imageAlt ?? "",
  };
}

// The body of POST or PUT /admin/products. The price goes as typed: the API refuses more than two decimals.
export function toProductRequest(values: ProductFormValues) {
  return {
    categoryId: Number(values.categoryId),
    name: values.name,
    description: values.description,
    howToUse: values.howToUse,
    sizeLabel: values.sizeLabel,
    packagingType: values.packagingType as PackagingType,
    price: values.price,
    inStock: values.inStock,
    active: values.active,
  };
}

export const serviceFormSchema = z.object({
  name: z.string().trim().min(1, "Enter the service name.").max(150, "Use 150 characters or fewer."),
  description: z.string().trim().max(4000, "Use 4000 characters or fewer."),
  price: z.string().trim().regex(PRICE, PRICE_MESSAGE),
  durationMinutes: z
    .string()
    .trim()
    .refine((value) => /^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 1440, "Enter the minutes, from 1 to 1440."),
  kind: z.string().refine(isKind, "Choose a kind."),
  active: z.boolean(),
});

export type ServiceFormValues = z.infer<typeof serviceFormSchema>;

export function serviceFormDefaults(service?: AdminService): ServiceFormValues {
  return {
    name: service?.name ?? "",
    description: service?.description ?? "",
    price: service?.price ?? "",
    durationMinutes: service ? String(service.durationMinutes) : "",
    kind: service?.kind ?? "TREATMENT",
    active: service?.active ?? true,
  };
}

export function toServiceRequest(values: ServiceFormValues) {
  return {
    name: values.name,
    description: values.description,
    price: values.price,
    durationMinutes: Number(values.durationMinutes),
    kind: values.kind as ServiceKind,
    active: values.active,
  };
}
