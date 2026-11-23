"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { FORM_CANCEL, FORM_SAVE } from "@/components/admin-buttons";
import { FormCard } from "@/components/form-card";
import { PhotoCard, usePhotoChoice } from "@/components/photo-field";
import { SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { SwitchRow } from "@/components/ui/switch";
import { PACKAGING_OPTIONS, type AdminCategory, type AdminProduct } from "@/lib/admin-types";
import { ALT_REQUIRED, savedHref } from "@/lib/admin-catalogue";
import { describeFailure } from "@/lib/auth-messages";
import { postForm, sendJson } from "@/lib/browser-api";
import { productFormDefaults, productFormSchema, toProductRequest, type ProductFormValues } from "@/lib/catalogue-forms";
import type { PackagingType } from "@/lib/catalogue";

const FIELDS = ["name", "sizeLabel", "categoryId", "packagingType", "price", "description", "howToUse", "inStock", "active"];

// The five lines of the board's "Shooting the photograph" card.
const SHOOTING = [
  "Portrait, 3 wide to 4 tall. Turn the phone upright.",
  "Daylight from one side. No flash, no ring light.",
  "The cream set, with the bottle left and the box right.",
  "Leave a hand’s width of space above and below the product.",
  "Do not add text, borders, stickers or a logo in the picture.",
];

// The owner's product form (A5, Admin-v2-Catalogue), for a new product and for an existing one. On the left what it is and the photograph, on the
// right stock and the shop, the shooting guide and the buttons. The form checks what it can before it sends, and the API checks everything again:
// its answer, field by field, always wins. A new product is saved before its photograph is sent; if the photograph then fails, the product exists,
// and the next save updates it instead of making a second one. The board's "In stock" is a count; v1 keeps only whether a product is in stock
// (CLAUDE.md), so it is a switch. Packaging is not on the board but the API needs it and the shop draws the plate from it until a photograph
// is added.
export function ProductForm({ categories, product }: { categories: AdminCategory[]; product?: AdminProduct }) {
  const router = useRouter();
  const photo = usePhotoChoice(product?.imageUrl ?? null);
  const [formError, setFormError] = useState<string>();
  const [savedId, setSavedId] = useState<number>();

  // The defaults go to useForm and also to each input: the inputs are uncontrolled, so without a defaultValue the server-rendered form would
  // show empty fields until the page hydrates.
  const defaults = productFormDefaults(product);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({ resolver: zodResolver(productFormSchema), defaultValues: defaults });
  const values = useWatch({ control });
  const isNew = !product && !savedId;

  async function onSubmit(submitted: ProductFormValues) {
    setFormError(undefined);
    photo.setError(undefined);
    // The description is saved with the file, so it is needed when there is a file to save; a saved photograph keeps its own.
    if (photo.file && !submitted.photoAlt) {
      setError("photoAlt", { message: ALT_REQUIRED });
      return;
    }

    const id = product?.id ?? savedId;
    const request = toProductRequest(submitted);
    const saved = id
      ? await sendJson<AdminProduct>("PUT", `/admin/products/${id}`, request)
      : await sendJson<AdminProduct>("POST", "/admin/products", request);
    if (!saved.ok) {
      const failure = describeFailure(saved, FIELDS);
      for (const [field, message] of Object.entries(failure.fieldErrors)) {
        setError(field as keyof ProductFormValues, { message });
      }
      setFormError(failure.formError);
      return;
    }
    setSavedId(saved.data.id);

    if (photo.file) {
      const upload = new FormData();
      upload.set("file", photo.file);
      upload.set("alt", submitted.photoAlt);
      const uploaded = await postForm(`/admin/products/${saved.data.id}/image`, upload);
      if (!uploaded.ok) {
        const failure = describeFailure(uploaded, ["file", "alt"]);
        photo.setError(failure.fieldErrors.file ?? failure.formError ?? "The photograph could not be uploaded.");
        if (failure.fieldErrors.alt) setError("photoAlt", { message: failure.fieldErrors.alt });
        setFormError("The product was saved, but its photograph was not. Choose the photograph again and save.");
        return;
      }
    }

    router.push(savedHref("/admin/products", id ? "saved" : "added"));
    router.refresh();
  }

  const packaging = (values.packagingType || "JAR") as PackagingType;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Link href="/admin/products" className="link-draw inline-flex items-center gap-[7px] text-[14px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 6 8 12l6 6" />
        </svg>
        Products
      </Link>
      <h2 className="mt-3.5 text-[26px] font-semibold leading-[34px] tracking-[-0.01em]">{product?.name ?? "A new product"}</h2>

      <div className="mt-5 grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start gap-6 @max-[1100px]/page:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-5">
          <FormCard title="What it is">
            <div className="mt-4 grid grid-cols-2 gap-[18px] @max-[560px]/page:grid-cols-1">
              <TextField boxed label="Name" placeholder="As it appears on the shop" error={errors.name?.message} defaultValue={defaults.name} {...register("name")} />
              <SelectField boxed label="Category" error={errors.categoryId?.message} defaultValue={defaults.categoryId} {...register("categoryId")}>
                <option value="">Choose a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-[18px] @max-[560px]/page:grid-cols-1">
              <TextField boxed label="Size" placeholder="15 ml, 50 g" error={errors.sizeLabel?.message} defaultValue={defaults.sizeLabel} {...register("sizeLabel")} />
              <TextField
                boxed
                label="Price (Rs.)"
                inputMode="decimal"
                placeholder="2400"
                hint="In rupees, for example 2000 or 1750.50."
                error={errors.price?.message}
                defaultValue={defaults.price}
                {...register("price")}
              />
            </div>
            <div className="mt-4">
              <SelectField
                boxed
                label="Packaging"
                hint="Draws the product plate until a photograph is added."
                error={errors.packagingType?.message}
                defaultValue={defaults.packagingType}
                {...register("packagingType")}
              >
                <option value="">Choose how it is packaged</option>
                {PACKAGING_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="mt-4">
              <TextField
                boxed
                label="Benefit line"
                placeholder="One plain sentence. No result and no medical claim."
                hint="This is the line under the price on the product page. Keep it factual: what it is, not what it will do."
                error={errors.description?.message}
                defaultValue={defaults.description}
                {...register("description")}
              />
            </div>
            <div className="mt-4">
              <TextAreaField boxed label="How to use" rows={3} placeholder="Two or three short lines." error={errors.howToUse?.message} defaultValue={defaults.howToUse} {...register("howToUse")} />
            </div>
          </FormCard>

          <PhotoCard
            imageUrl={photo.shown}
            size={photo.size}
            state={photo.state}
            name={values.name || "Product name"}
            sizeLabel={values.sizeLabel || null}
            packaging={packaging}
            alt={{ defaultValue: defaults.photoAlt, ...register("photoAlt") }}
            altText={values.photoAlt ?? ""}
            altLocked={Boolean(photo.shown) && !photo.file}
            altError={errors.photoAlt?.message}
            fileError={photo.error}
            onFile={photo.choose}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <FormCard title="Stock and the shop">
            <div className="mt-4">
              <SwitchRow
                label="In stock"
                hint="On when you can sell it. Off shows it with an Out of stock chip."
                checked={Boolean(values.inStock)}
                onChange={(on) => setValue("inStock", on, { shouldDirty: true })}
              />
            </div>
            <div className="mt-4">
              <SwitchRow
                label="Show on the shop"
                hint="Off hides it from customers without deleting it."
                checked={Boolean(values.active)}
                onChange={(on) => setValue("active", on, { shouldDirty: true })}
              />
            </div>
            <div className="mt-4 rounded-card bg-paper-3 px-[15px] py-[13px] text-[13px] leading-5 text-ink-2">
              When a product is not in stock the shop shows it with an Out of stock chip rather than hiding it, so customers can still see it exists.
            </div>
          </FormCard>

          <FormCard title="Shooting the photograph">
            <ol className="mt-3 list-decimal pl-[18px] text-[14px] leading-[23px] text-ink-2">
              {SHOOTING.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p className="mt-2 text-[12px] leading-[18px] text-ink-3">
              The shop grades every stock photograph it holds, but never yours. What you shoot is what customers see.
            </p>
          </FormCard>

          {formError ? (
            <p role="alert" className="text-[14px] leading-[21px] text-clay">
              {formError}
            </p>
          ) : null}
          <div className="flex gap-2.5">
            <button type="submit" disabled={isSubmitting} className={FORM_SAVE}>
              {isSubmitting ? "Saving…" : isNew ? "Add the product" : "Save changes"}
            </button>
            <Link href="/admin/products" className={FORM_CANCEL}>
              Cancel
            </Link>
          </div>
        </div>
      </div>
    </form>
  );
}
