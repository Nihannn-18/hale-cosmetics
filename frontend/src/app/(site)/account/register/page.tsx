import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { RegisterForm } from "@/components/auth-forms";
import { currentSession } from "@/lib/current-session";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Create an account" };

// Not in the approved designs (see the log in page).
export default async function RegisterPage({ searchParams }: PageProps<"/account/register">) {
  const next = safeNext((await searchParams).next, "/account");
  if (await currentSession()) redirect(next);

  return (
    <div className="mx-auto w-full max-w-[400px] py-[clamp(8px,3vw,40px)]">
      <h1 className="font-display text-[length:clamp(34px,4.4vw,48px)] font-light">Create an account</h1>
      <p className="mt-3 text-[14px] leading-[1.7] text-espresso-900/60">
        With an account you can see your orders and, once your consultation is done, request treatments.
      </p>
      <div className="mt-8">
        <RegisterForm next={next} />
      </div>
    </div>
  );
}
