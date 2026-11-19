"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";

import { formButton } from "@/components/button-styles";
import { TextField } from "@/components/text-field";
import { describeFailure } from "@/lib/auth-messages";
import { loginSchema, registerSchema, type LoginValues, type RegisterValues } from "@/lib/auth-schemas";
import { postJson } from "@/lib/browser-api";
import type { Session } from "@/lib/session";

// What someone is told when the owner form is used with a customer's login. The same words as a wrong password,
// so the form never says which kinds of account exist.
const NOT_AN_OWNER = "Email or password is incorrect.";

function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-[14px] text-clay-700">
      {children}
    </p>
  );
}

// "owner" is the dashboard's sign-in; "customer" is the shop's login. They differ only in where they lead and in
// refusing a customer's login on the owner's form. The API decides who may do what; this is only the way in.
export function LoginForm({ variant, next }: { variant: "owner" | "customer"; next: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string>();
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
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
      <TextField
        label="Email"
        type="email"
        autoComplete="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      {formError ? <FormError>{formError}</FormError> : null}
      <button type="submit" disabled={isSubmitting} className={formButton}>
        Sign in
      </button>
      {variant === "customer" ? (
        <p className="text-[14px] text-espresso-900/68">
          New here?{" "}
          <Link href={`/account/register?next=${encodeURIComponent(next)}`} className="border-b border-espresso-900/25 text-espresso-900">
            Create an account
          </Link>
        </p>
      ) : null}
    </form>
  );
}

export function RegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string>();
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
    router.replace(next);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5">
      <TextField label="Full name" autoComplete="name" error={errors.fullName?.message} {...register("fullName")} />
      <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <TextField
        label="Phone number"
        type="tel"
        autoComplete="tel"
        placeholder="07x xxx xxxx"
        error={errors.phone?.message}
        {...register("phone")}
      />
      <TextField
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="At least 10 characters."
        error={errors.password?.message}
        {...register("password")}
      />
      {formError ? <FormError>{formError}</FormError> : null}
      <button type="submit" disabled={isSubmitting} className={formButton}>
        Create account
      </button>
      <p className="text-[14px] text-espresso-900/68">
        Already have an account?{" "}
        <Link href={`/account/login?next=${encodeURIComponent(next)}`} className="border-b border-espresso-900/25 text-espresso-900">
          Log in
        </Link>
      </p>
    </form>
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
