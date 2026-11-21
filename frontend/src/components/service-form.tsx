"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { outlineButton, primaryButton } from "@/components/button-styles";
import { SelectField, TextAreaField, Toggle } from "@/components/form-controls";
import { TextField } from "@/components/text-field";
import { KIND_OPTIONS, type AdminService } from "@/lib/admin-types";
import { describeFailure } from "@/lib/auth-messages";
import { sendJson } from "@/lib/browser-api";
import { serviceFormDefaults, serviceFormSchema, toServiceRequest, type ServiceFormValues } from "@/lib/catalogue-forms";

const FIELDS = ["name", "description", "price", "durationMinutes", "kind", "active"];

// The owner's service form (A6). Not in the approved designs, which show only the list; it reuses the product
// form's pieces.
export function ServiceForm({ service }: { service?: AdminService }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string>();
  // The defaults go to useForm and also to each input: the inputs are uncontrolled, so without a defaultValue the
  // server-rendered form would show empty fields until the page hydrates.
  const defaults = serviceFormDefaults(service);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ServiceFormValues>({ resolver: zodResolver(serviceFormSchema), defaultValues: defaults });
  const active = useWatch({ control, name: "active" });

  async function onSubmit(values: ServiceFormValues) {
    setFormError(undefined);
    const request = toServiceRequest(values);
    const saved = service
      ? await sendJson("PUT", `/admin/services/${service.id}`, request)
      : await sendJson("POST", "/admin/services", request);
    if (!saved.ok) {
      const failure = describeFailure(saved, FIELDS);
      for (const [field, message] of Object.entries(failure.fieldErrors)) {
        setError(field as keyof ServiceFormValues, { message });
      }
      setFormError(failure.formError);
      return;
    }
    router.push("/admin/services?saved=1");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-[560px]">
      <Link href="/admin/services" className="text-label uppercase text-espresso-900/68 hover:text-champagne-900">
        ← Services
      </Link>
      <h2 className="mt-4 font-display text-[34px] font-light">{service?.name ?? "New service"}</h2>

      <div className="mt-7 grid gap-5">
        <TextField label="Name" error={errors.name?.message} defaultValue={defaults.name} {...register("name")} />
        <TextAreaField label="Description" error={errors.description?.message} defaultValue={defaults.description} {...register("description")} />
        <TextField label="Price (LKR)" inputMode="decimal" hint="In rupees, for example 7500." error={errors.price?.message} defaultValue={defaults.price} {...register("price")} />
        <TextField label="Duration (minutes)" inputMode="numeric" error={errors.durationMinutes?.message} defaultValue={defaults.durationMinutes} {...register("durationMinutes")} />
        <SelectField
          label="Kind"
          hint="A consultation has no gate. A treatment needs a suitable consultation first."
          error={errors.kind?.message}
          defaultValue={defaults.kind} {...register("kind")}
        >
          {KIND_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
        <Toggle label="Active on the website" checked={Boolean(active)} onChange={(on) => setValue("active", on, { shouldDirty: true })} />

        {formError ? (
          <p role="alert" className="text-[14px] text-clay-700">
            {formError}
          </p>
        ) : null}
        <div className="mt-[6px] flex flex-wrap gap-3">
          <button type="submit" disabled={isSubmitting} className={`${primaryButton} min-h-[46px] px-[22px] tracking-[0.14em] disabled:opacity-60`}>
            Save service
          </button>
          <Link href="/admin/services" className={`${outlineButton} min-h-[46px] px-[22px]`}>
            Cancel
          </Link>
        </div>
      </div>
    </form>
  );
}
