import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth-forms";
import { AuthSplit } from "@/components/auth-split";
import { currentSession } from "@/lib/current-session";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Log in" };

// The customer's log in: the form beside the showcase (the slideshow, the shop's line and the three cards), with no navigation or footer.
// The note is the words the board gave this page, now under the form: a consultation needs no account, a treatment request does.
export default async function CustomerLoginPage({ searchParams }: PageProps<"/account/login">) {
  const next = safeNext((await searchParams).next, "/account");
  if (await currentSession()) redirect(next);

  return (
    <AuthSplit title="Log in" sub="For your orders and your treatment requests." note="A treatment request needs an account. A consultation does not.">
      <LoginForm variant="customer" next={next} />
    </AuthSplit>
  );
}
