import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RegisterForm } from "@/components/auth-forms";
import { AuthSplit } from "@/components/auth-split";
import { currentSession } from "@/lib/current-session";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Create an account" };

// Not in the approved designs (see the log in page).
export default async function RegisterPage({ searchParams }: PageProps<"/account/register">) {
  const next = safeNext((await searchParams).next, "/account");
  if (await currentSession()) redirect(next);

  return (
    <AuthSplit
      title="Create an account"
      intro="With an account you can see your orders and, once your consultation is done, request treatments."
    >
      <RegisterForm next={next} />
    </AuthSplit>
  );
}
