import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { outlineButton } from "@/components/button-styles";
import { LogoutButton } from "@/components/auth-forms";
import { currentSession } from "@/lib/current-session";

export const metadata: Metadata = { title: "Your account" };

// The customer's own page. The order and booking history from the design arrives with orders (phase 3) and
// bookings (phase 4); for now it shows who is logged in and lets them log out.
export default async function AccountPage() {
  const session = await currentSession();
  if (!session) redirect("/account/login?next=%2Faccount");
  if (session.role === "OWNER") redirect("/admin");

  return (
    <div>
      <h1 className="font-display text-[length:clamp(34px,4.4vw,56px)] font-light">Your account</h1>
      <dl className="mt-8 grid max-w-[420px] gap-5 border-t border-hairline pt-6">
        <div>
          <dt className="text-label uppercase text-espresso-900/45">Name</dt>
          <dd className="mt-2 text-[16px]">{session.fullName}</dd>
        </div>
        <div>
          <dt className="text-label uppercase text-espresso-900/45">Email</dt>
          <dd className="mt-2 text-[16px]">{session.email}</dd>
        </div>
      </dl>
      <div className="mt-8">
        <LogoutButton redirectTo="/shop" className={outlineButton}>
          Log out
        </LogoutButton>
      </div>
    </div>
  );
}
