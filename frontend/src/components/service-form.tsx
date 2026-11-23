"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import { FORM_CANCEL, FORM_SAVE } from "@/components/admin-buttons";
import { FormCard } from "@/components/form-card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/fields";
import { SwitchRow } from "@/components/ui/switch";
import { GATE_NOTE, offerLabel, savedHref } from "@/lib/admin-catalogue";
import { KIND_OPTIONS, type AdminService } from "@/lib/admin-types";
import { describeFailure } from "@/lib/auth-messages";
import { sendJson } from "@/lib/browser-api";
import { serviceFormDefaults, serviceFormSchema, toServiceRequest, type ServiceFormValues } from "@/lib/catalogue-forms";
import type { ServiceKind } from "@/lib/catalogue";

const FIELDS = ["name", "description", "price", "durationMinutes", "kind", "active"];

// The owner's service form (A6, Admin-v2-Catalogue): what it is on the left; the gate and whether the site offers it on the right. Whether a
// consultation comes first is not a switch: rule R1 gates every treatment and never the consultation, so it follows the service's kind, and the
// card says which it is. The board's "What happens on the day" and "Afterwards" are not drawn: a service has no such fields.
export function ServiceForm({ service }: { service?: AdminService }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string>();
  // The defaults go to useForm and also to each input: the inputs are uncontrolled, so without a defaultValue the server-rendered form would
  // show empty fields until the page hydrates.
  const defaults = serviceFormDefaults(service);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ServiceFormValues>({ resolver: zodResolver(serviceFormSchema), defaultValues: defaults });
  const values = useWatch({ control });
  const kind = (values.kind === "CONSULTATION" ? "CONSULTATION" : "TREATMENT") satisfies ServiceKind;

  async function onSubmit(submitted: ServiceFormValues) {
    setFormError(undefined);
    const request = toServiceRequest(submitted);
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
    router.push(savedHref("/admin/services", service ? "saved" : "added"));
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <Link href="/admin/services" className="link-draw inline-flex items-center gap-[7px] text-[14px] text-ink-2 focus-visible:focus-ring pointer-coarse:min-h-11">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 6 8 12l6 6" />
        </svg>
        Services
      </Link>
      <h2 className="mt-3.5 text-[26px] font-semibold leading-[34px] tracking-[-0.01em]">{service?.name ?? "A new service"}</h2>

      <div className="mt-5 grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] items-start gap-6 @max-[1100px]/page:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-5">
          <FormCard title="What it is">
            <div className="mt-4">
              <TextField boxed label="Name" error={errors.name?.message} defaultValue={defaults.name} {...register("name")} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-[18px] @max-[560px]/page:grid-cols-1">
              <TextField
                boxed
                label="Duration (minutes)"
                inputMode="numeric"
                placeholder="60"
                hint="The calendar blocks this much time, and the clash check uses it."
                error={errors.durationMinutes?.message}
                defaultValue={defaults.durationMinutes}
                {...register("durationMinutes")}
              />
              <TextField
                boxed
                label="Price (Rs.)"
                inputMode="decimal"
                placeholder="7500"
                hint="Shown on the treatment page so people can plan."
                error={errors.price?.message}
                defaultValue={defaults.price}
                {...register("price")}
              />
            </div>
            <div className="mt-4">
              <TextAreaField
                boxed
                label="What this treatment is"
                rows={3}
                placeholder="Two or three plain sentences. No result, no promise, no medical claim."
                error={errors.description?.message}
                defaultValue={defaults.description}
                {...register("description")}
              />
            </div>
          </FormCard>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <FormCard title="The gate">
            <div className="mt-4">
              <SelectField
                boxed
                label="Kind"
                hint="A consultation has no gate. A treatment needs a suitable consultation first."
                error={errors.kind?.message}
                defaultValue={defaults.kind}
                {...register("kind")}
              >
                {KIND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className={`mt-4 rounded-card px-[15px] py-[13px] text-[13px] leading-5 text-ink-2 ${kind === "TREATMENT" ? "bg-paper-3" : "bg-amber-tint"}`}>{GATE_NOTE[kind]}</div>
          </FormCard>

          <FormCard title="On the site">
            <div className="mt-4">
              <SwitchRow
                label={offerLabel(kind)}
                hint="Off shows the withdrawn state on its page."
                checked={Boolean(values.active)}
                onChange={(on) => setValue("active", on, { shouldDirty: true })}
              />
            </div>
          </FormCard>

          {formError ? (
            <p role="alert" className="text-[14px] leading-[21px] text-clay">
              {formError}
            </p>
          ) : null}
          <div className="flex gap-2.5">
            <button type="submit" disabled={isSubmitting} className={FORM_SAVE}>
              {isSubmitting ? "Saving…" : service ? "Save changes" : "Add the service"}
            </button>
            <Link href="/admin/services" className={FORM_CANCEL}>
              Cancel
            </Link>
          </div>
        </div>
      </div>
    </form>
  );
}
