import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RegisterForm } from "@/components/auth-forms";
import { AuthSplit } from "@/components/auth-split";
import { currentSession } from "@/lib/current-session";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/account/register">) {
  const next = safeNext((await searchParams).next, "/account");
  if (await currentSession()) redirect(next);

  return (
    <AuthSplit
      title="Create an account"
      sub="It takes a minute, and it keeps your orders and your requests in one place."
      caption="Your orders and requests, in one place."
    >
      <RegisterForm next={next} />
    </AuthSplit>
  );
}
