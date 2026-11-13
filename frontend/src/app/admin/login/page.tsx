import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoginForm } from "@/components/auth-forms";
import { OwnerPanel } from "@/components/owner-panel";
import { currentSession } from "@/lib/current-session";
import { pickPlates } from "@/lib/owner-panel";
import { safeNext } from "@/lib/safe-next";
import { loadShopProducts } from "@/lib/shop";

export const metadata: Metadata = { title: "Owner sign in" };

// The panel shows a few of the real products. They load inside their own Suspense boundary, so a slow API never holds
// up the sign-in form, and if the API is down the panel is simply the lotus without plates.
async function OwnerPanelWithProducts() {
  const result = await loadShopProducts({});
  return <OwnerPanel products={result.status === "ready" ? pickPlates(result.products) : []} />;
}

export default async function OwnerSignInPage({ searchParams }: PageProps<"/admin/login">) {
  const session = await currentSession();
  if (session?.role === "OWNER") redirect("/admin");

  // Only a dashboard page is a sensible place to land after owner sign in.
  const next = safeNext((await searchParams).next, "/admin");

  return (
    <main className="grid min-h-screen grid-cols-[repeat(auto-fit,minmax(320px,1fr))]">
      <div className="flex items-center justify-center p-[clamp(32px,6vw,80px)]">
        <div className="w-full max-w-[360px]">
          <Image src="/logo.png" alt="HALE" width={366} height={135} priority className="h-6 w-auto" />
          <h1 className="mt-[34px] font-display text-[40px] font-light">Owner sign in</h1>
          <p className="mt-[10px] text-[14px] text-espresso-900/60">This area is for the owner and staff.</p>
          <div className="mt-8">
            <LoginForm variant="owner" next={next.startsWith("/admin") ? next : "/admin"} />
          </div>
        </div>
      </div>
      <Suspense fallback={<OwnerPanel products={[]} />}>
        <OwnerPanelWithProducts />
      </Suspense>
    </main>
  );
}
