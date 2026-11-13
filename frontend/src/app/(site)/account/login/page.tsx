import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth-forms";
import { AuthSplit } from "@/components/auth-split";
import { currentSession } from "@/lib/current-session";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Log in" };

// Not in the approved designs, which show only the owner's sign in. Built from the same form pieces, in the
// split layout the Landing hero uses (see AuthSplit); the team can replace the layout when a design exists.
export default async function CustomerLoginPage({ searchParams }: PageProps<"/account/login">) {
  const next = safeNext((await searchParams).next, "/account");
  if (await currentSession()) redirect(next);

  return (
    <AuthSplit title="Log in">
      <LoginForm variant="customer" next={next} />
    </AuthSplit>
  );
}
