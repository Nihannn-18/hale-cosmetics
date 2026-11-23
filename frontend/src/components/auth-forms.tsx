"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";

import { FormMessage, toneFor } from "@/components/ui/form-message";
import { TextField } from "@/components/ui/fields";
import { PasswordField } from "@/components/ui/password-field";
import { PillButton } from "@/components/ui/pill-button";
import { ACCOUNT_CREATED_STATUS, SIGNED_IN_STATUS, describeFailure, loginWord, registerWord } from "@/lib/auth-messages";
import { loginSchema, registerSchema, type LoginValues, type RegisterValues } from "@/lib/auth-schemas";
import { postJson } from "@/lib/browser-api";
import type { Session } from "@/lib/session";

// What someone is told when the owner form is used with a customer's login. The same words as a wrong password,
// so the form never says which kinds of account exist.
const NOT_AN_OWNER = "Email or password is incorrect.";

const SWAP = "link-draw inline-flex items-center font-semibold text-ink focus-visible:focus-ring pointer-coarse:min-h-11";

// "owner" is the dashboard's sign-in; "customer" is the shop's login. They differ only in where they lead and in
// refusing a customer's login on the owner's form. The API decides who may do what; this is only the way in.
export function LoginForm({ variant, next }: { variant: "owner" | "customer"; next: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string>();
  // The customer's button keeps holding after a good answer, until the next page arrives (the owner's form is as the board draws it).
  const [redirecting, setRedirecting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginValues) {
    setFormError(undefined);
    const result = await postJson<Session>("/auth/login", values);

    if (!result.ok) {
      setFormError(describeFailure(result, ["email", "password"]).formError);
      return;
    }
    if (variant === "owner" && result.data.role !== "OWNER") {
      await postJson("/auth/logout", {});
      setFormError(NOT_AN_OWNER);
      return;
    }
    if (variant === "customer") setRedirecting(true);
    router.replace(next);
    router.refresh();
  }

  // The owner's sign in is a card of dark glass over a photograph (Admin-v2-SignIn), so its fields, messages and button are the on-dark ones.
  const onDark = variant === "owner";

  return (
    <>
      {formError ? (
        <div className="mb-[26px]">
          <FormMessage tone={toneFor(formError)} onDark={onDark}>
            {formError}
          </FormMessage>
        </div>
      ) : null}
      <form onSubmit={handleSubmit(onSubmit)} noValidate aria-busy={isSubmitting || undefined}>
        <div className={`grid ${onDark ? "gap-6" : "gap-[22px]"}`}>
          <TextField label="Email" type="email" autoComplete="email" onDark={onDark} error={errors.email?.message} {...register("email")} />
          <PasswordField label="Password" autoComplete="current-password" onDark={onDark} error={errors.password?.message} {...register("password")} />
        </div>
        <div className="mt-[34px]">
          <PillButton type="submit" fullWidth tone={onDark ? "onDark" : "onLight"} loading={isSubmitting || redirecting}>
            {loginWord({ submitting: isSubmitting, redirecting })}
          </PillButton>
        </div>
        <p role="status" className="sr-only">
          {redirecting ? SIGNED_IN_STATUS : ""}
        </p>
        {variant === "customer" ? (
          <p className="mt-6 t-body text-ink-2">
            New here?{" "}
            <Link href={`/account/register?next=${encodeURIComponent(next)}`} className={SWAP}>
              Create an account
            </Link>
          </p>
        ) : null}
      </form>
    </>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string>();
  const [redirecting, setRedirecting] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  async function onSubmit(values: RegisterValues) {
    setFormError(undefined);
    const result = await postJson<Session>("/auth/register", values);

    if (!result.ok) {
      const failure = describeFailure(result, ["fullName", "email", "phone", "password"]);
      for (const [field, message] of Object.entries(failure.fieldErrors)) {
        setError(field as keyof RegisterValues, { message });
      }
      setFormError(failure.formError);
      return;
    }
    setRedirecting(true);
    router.replace(next);
    router.refresh();
  }

  return (
    <>
      {formError ? (
        <div className="mb-[26px]">
          <FormMessage tone={toneFor(formError)}>{formError}</FormMessage>
        </div>
      ) : null}
      <form onSubmit={handleSubmit(onSubmit)} noValidate aria-busy={isSubmitting || undefined}>
        <div className="grid gap-[22px]">
          <TextField label="Full name" autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
          <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
          <TextField label="Phone number" type="tel" autoComplete="tel" placeholder="07x xxx xxxx" error={errors.phone?.message} {...register("phone")} />
          <PasswordField label="Password" autoComplete="new-password" hint="At least 10 characters." error={errors.password?.message} {...register("password")} />
        </div>
        <div className="mt-[34px]">
          <PillButton type="submit" fullWidth loading={isSubmitting || redirecting}>
            {registerWord({ submitting: isSubmitting, redirecting })}
          </PillButton>
        </div>
        <p role="status" className="sr-only">
          {redirecting ? ACCOUNT_CREATED_STATUS : ""}
        </p>
        <p className="mt-6 t-body text-ink-2">
          Already have an account?{" "}
          <Link href={`/account/login?next=${encodeURIComponent(next)}`} className={SWAP}>
            Log in
          </Link>
        </p>
      </form>
    </>
  );
}

// Ends the login: the API clears the cookie, then the page goes where it is told and asks the server for a fresh view.
export function LogoutButton({ redirectTo, className, children }: { redirectTo: string; className: string; children: ReactNode }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    await postJson("/auth/logout", {});
    router.replace(redirectTo);
    router.refresh();
  }

  return (
    <button type="button" onClick={logout} disabled={pending} className={className}>
      {children}
    </button>
  );
}
