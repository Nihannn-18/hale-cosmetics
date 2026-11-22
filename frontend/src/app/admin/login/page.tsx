import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OwnerSignIn } from "@/components/owner-sign-in";
import { currentSession } from "@/lib/current-session";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Owner sign in" };

export default async function OwnerSignInPage({ searchParams }: PageProps<"/admin/login">) {
  const session = await currentSession();
  if (session?.role === "OWNER") redirect("/admin");

  // Only a dashboard page is a sensible place to land after owner sign in.
  const next = safeNext((await searchParams).next, "/admin");

  return <OwnerSignIn next={next.startsWith("/admin") ? next : "/admin"} />;
}
