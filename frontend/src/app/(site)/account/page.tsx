import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { LogoutButton } from "@/components/auth-forms";
import { outlineButton } from "@/components/button-styles";
import { AccountOverview } from "@/components/account-overview";
import { LoadError } from "@/components/load-error";
import { OrderHistory, OrderPager } from "@/components/order-history";
import { currentSession } from "@/lib/current-session";
import { loadMyOrders, pagerFor, parsePage } from "@/lib/my-orders";

export const metadata: Metadata = { title: "Your account" };

// The customer's own page: who is logged in and their orders, newest first, each opening its own page. The Bookings tab of
// the design arrives with bookings (phase 4).
export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const session = await currentSession();
  if (!session) redirect("/account/login?next=%2Faccount");
  if (session.role === "OWNER") redirect("/admin");

  const page = parsePage((await searchParams).page);
  const result = await loadMyOrders(page);
  // A page number past the last one (an old bookmark) goes back to the first page.
  if (result.status === "ready" && result.orders.length === 0 && page > 1) redirect("/account");

  return (
    <div>
      <AccountOverview name={session.fullName ?? session.email} email={session.email}>
        {result.status === "ready" ? (
          <>
            <OrderHistory orders={result.orders} />
            <OrderPager {...pagerFor(page, result.totalPages)} />
          </>
        ) : (
          <LoadError title="We could not load your orders.">Check your connection and try again.</LoadError>
        )}
      </AccountOverview>
      <div className="mt-12">
        <LogoutButton redirectTo="/shop" className={outlineButton}>
          Log out
        </LogoutButton>
      </div>
    </div>
  );
}
