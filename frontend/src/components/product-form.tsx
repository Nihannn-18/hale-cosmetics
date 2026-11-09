"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { useForm, useWatch } from "react-hook-form";

import { outlineButton, primaryButton } from "@/components/button-styles";
import { SelectField, TextAreaField, Toggle } from "@/components/form-controls";
import { ProductPlate } from "@/components/product-plate";
import { TextField } from "@/components/text-field";
import { PACKAGING_OPTIONS, type AdminCategory, type AdminProduct } from "@/lib/admin-types";
import { describeFailure } from "@/lib/auth-messages";
import { postForm, sendJson } from "@/lib/browser-api";
import { productFormDefaults, productFormSchema, toProductRequest, type ProductFormValues } from "@/lib/catalogue-forms";
import type { PackagingType } from "@/lib/catalogue";
import { checkImageFile } from "@/lib/image-file";

const FIELDS = ["name", "sizeLabel", "categoryId", "packagingType", "price", "description", "howToUse", "inStock", "active"];

// The owner's product form (A5), for a new product and for an existing one. The photo preview on the right is the
// same plate or photo the shop will show, drawn from what is typed, so the owner sees the result before saving.
export function ProductForm({ categories, product }: { categories: AdminCategory[]; product?: AdminProduct }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  // The chosen photo and a preview address the browser makes for it. The address is released when the photo is
  // replaced and when the form closes, or it would stay in memory.
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const previewUrl = useRef<string | null>(null);
  const [photoError, setPhotoError] = useState<string>();
  const [formError, setFormError] = useState<string>();
  // A new product is saved before its photo is sent. If the photo then fails, the product exists, and the next
  // save must update it instead of making a second one.
  const [savedId, setSavedId] = useState<number>();
  const [dragging, setDragging] = useState(false);

  // The defaults go to useForm and also to each input: the inputs are uncontrolled, so without a defaultValue the
  // server-rendered form would show empty fields until the page hydrates.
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

  useEffect(() => {
    return () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    };
  }, []);

  function choose(chosen: File | undefined) {
    if (!chosen) return;
    const problem = checkImageFile(chosen);
    setPhotoError(problem ?? undefined);
    if (problem) return;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = URL.createObjectURL(chosen);
    setPhoto({ file: chosen, url: previewUrl.current });
  }

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files[0]);
  }

  async function onSubmit(submitted: ProductFormValues) {
    setFormError(undefined);
    setPhotoError(undefined);
    if (photo && !submitted.photoAlt) {
      setError("photoAlt", { message: "Describe the photo for people who cannot see it." });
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

    if (photo) {
      const upload = new FormData();
      upload.set("file", photo.file);
      upload.set("alt", submitted.photoAlt);
      const uploaded = await postForm(`/admin/products/${saved.data.id}/image`, upload);
      if (!uploaded.ok) {
        const failure = describeFailure(uploaded, ["file", "alt"]);
        setPhotoError(failure.fieldErrors.file ?? failure.formError ?? "The photo could not be uploaded.");
        if (failure.fieldErrors.alt) setError("photoAlt", { message: failure.fieldErrors.alt });
        setFormError("The product was saved, but its photo was not. Choose the photo again and save.");
        return;
      }
    }

    router.push("/admin/products?saved=1");
    router.refresh();
  }

  const categoryName = categories.find((category) => String(category.id) === values.categoryId)?.name ?? "";
  const preview = {
    name: values.name || "Product name",
    sizeLabel: values.sizeLabel || null,
    packagingType: (values.packagingType || "JAR") as PackagingType,
    categoryName,
    imageUrl: photo?.url ?? product?.imageUrl ?? null,
    imageAlt: values.photoAlt || product?.imageAlt || null,
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-[880px]">
      <Link href="/admin/products" className="text-label uppercase text-espresso-900/55 hover:text-champagne-700">
        ← Products
      </Link>
      <h1 className="mt-4 font-display text-[34px] font-light">{product?.name ?? "New product"}</h1>

      <div className="mt-7 grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] items-start gap-9">
        <div className="grid min-w-0 gap-5">
          <TextField label="Name" error={errors.name?.message} defaultValue={defaults.name} {...register("name")} />
          <TextField label="Size" placeholder="15 ml" error={errors.sizeLabel?.message} defaultValue={defaults.sizeLabel} {...register("sizeLabel")} />
          <SelectField label="Category" error={errors.categoryId?.message} defaultValue={defaults.categoryId} {...register("categoryId")}>
            <option value="">Choose a category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
          <SelectField
            label="Packaging"
            hint="Draws the product plate until a photo is uploaded."
            error={errors.packagingType?.message}
            defaultValue={defaults.packagingType} {...register("packagingType")}
          >
            <option value="">Choose how it is packaged</option>
            {PACKAGING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Price (LKR)"
            inputMode="decimal"
            hint="In rupees, for example 2000 or 1750.50."
            error={errors.price?.message}
            defaultValue={defaults.price} {...register("price")}
          />
          <TextAreaField label="Description" error={errors.description?.message} defaultValue={defaults.description} {...register("description")} />
          <TextAreaField label="How to use" error={errors.howToUse?.message} defaultValue={defaults.howToUse} {...register("howToUse")} />

          <div className="flex flex-wrap gap-[26px]">
            <Toggle label="In stock" checked={Boolean(values.inStock)} onChange={(on) => setValue("inStock", on, { shouldDirty: true })} />
            <Toggle
              label="Active on the website"
              checked={Boolean(values.active)}
              onChange={(on) => setValue("active", on, { shouldDirty: true })}
            />
          </div>

          {formError ? (
            <p role="alert" className="text-[14px] text-clay-700">
              {formError}
            </p>
          ) : null}
          <div className="mt-[6px] flex flex-wrap gap-3">
            <button type="submit" disabled={isSubmitting} className={`${primaryButton} min-h-[46px] px-[22px] tracking-[0.14em] disabled:opacity-60`}>
              Save product
            </button>
            <Link href="/admin/products" className={`${outlineButton} min-h-[46px] px-[22px]`}>
              Cancel
            </Link>
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.14em] text-espresso-900/50">Product photo</div>
          <div className="mt-3">
            <ProductPlate product={preview} tilt={false} />
          </div>
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
            className={`mt-3 rounded-md border border-dashed p-5 text-center ${dragging ? "border-champagne-500 bg-sand-100" : "border-espresso-900/30"}`}
          >
            <div className="text-[14px]">{photo ? photo.file.name : "Drop a photo here, or browse"}</div>
            <p className="mt-2 text-[12px] leading-[1.7] text-espresso-900/60">
              Square, at least 1200 × 1200. Plain white or soft sand background, product centred, no text on the image. Until
              you upload one, the plate above is shown. JPG, PNG or WebP, up to 5 MB.
            </p>
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              tabIndex={-1}
              aria-label="Product photo file"
              onChange={(event) => choose(event.target.files?.[0])}
            />
            <button type="button" onClick={() => fileInput.current?.click()} className={`${outlineButton} mt-[14px] min-h-10 px-[18px] tracking-[0.12em]`}>
              Choose file
            </button>
            {photoError ? (
              <p role="alert" className="mt-3 text-[12px] text-clay-500">
                {photoError}
              </p>
            ) : null}
          </div>
          <div className="mt-5">
            <TextField
              label="Photo description"
              hint="Read aloud to people who cannot see the photo. Required when you add one."
              error={errors.photoAlt?.message}
              defaultValue={defaults.photoAlt} {...register("photoAlt")}
            />
          </div>
        </div>
      </div>
    </form>
  );
}
