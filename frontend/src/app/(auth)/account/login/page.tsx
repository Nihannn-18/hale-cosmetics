import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth-forms";
import { AuthSplit } from "@/components/auth-split";
import { currentSession } from "@/lib/current-session";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Log in" };

// The customer's log in (Public-v2-SignIn): the form beside a photograph, with no navigation or footer.
export default async function CustomerLoginPage({ searchParams }: PageProps<"/account/login">) {
  const next = safeNext((await searchParams).next, "/account");
  if (await currentSession()) redirect(next);

  return (
    <AuthSplit title="Log in" sub="For your orders and your treatment requests." caption="A treatment request needs an account. A consultation does not.">
      <LoginForm variant="customer" next={next} />
    </AuthSplit>
  );
}
