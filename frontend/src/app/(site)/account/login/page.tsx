import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LoginForm } from "@/components/auth-forms";
import { currentSession } from "@/lib/current-session";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Log in" };

// Not in the approved designs, which show only the owner's sign in. Built from the same form pieces; the team
// can replace the layout when a design exists.
export default async function CustomerLoginPage({ searchParams }: PageProps<"/account/login">) {
  const next = safeNext((await searchParams).next, "/account");
  if (await currentSession()) redirect(next);

  return (
    <div className="mx-auto w-full max-w-[400px] py-[clamp(8px,3vw,40px)]">
      <h1 className="font-display text-[length:clamp(34px,4.4vw,48px)] font-light">Log in</h1>
      <div className="mt-8">
        <LoginForm variant="customer" next={next} />
      </div>
    </div>
  );
}
