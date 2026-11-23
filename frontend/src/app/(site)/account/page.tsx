import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AccountOverview } from "@/components/account-overview";
import { RetryButton } from "@/components/ui/retry-button";
import { ErrorState } from "@/components/ui/states";
import { OrderHistory, OrderPager } from "@/components/order-history";
import { currentSession } from "@/lib/current-session";
import { BookingHistory } from "@/components/booking-history";
import { accountTabHref, loadMyAppointments, parseAccountTab } from "@/lib/my-appointments";
import { loadMyOrders, pagerFor, parsePage } from "@/lib/my-orders";

export const metadata: Metadata = { title: "Your account" };

// The customer's own page: who is logged in and, on two tabs, their orders and their bookings, newest first. An order opens its
// own page; a booking is shown as it stands (Requested until the owner confirms it, rule R2). The tab is in the address
// (?tab=bookings), so each list is built on the server.
export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const session = await currentSession();
  if (!session) redirect("/account/login?next=%2Faccount");
  if (session.role === "OWNER") redirect("/admin");

  const query = await searchParams;
  const tab = parseAccountTab(query.tab);
  const page = parsePage(query.page);

  return (
    <AccountOverview email={session.email} tab={tab}>
      {tab === "bookings" ? <BookingsTab page={page} /> : <OrdersTab page={page} />}
    </AccountOverview>
  );
}

async function OrdersTab({ page }: { page: number }) {
  const result = await loadMyOrders(page);
  // A page number past the last one (an old bookmark) goes back to the first page.
  if (result.status === "ready" && result.orders.length === 0 && page > 1) redirect("/account");

  if (result.status !== "ready") {
    return (
      <div className="mt-10">
        <ErrorState page title="We could not load your orders" retry={<RetryButton />}>
          Nothing was lost.
        </ErrorState>
      </div>
    );
  }
  return (
    <>
      <OrderHistory orders={result.orders} />
      <OrderPager {...pagerFor(page, result.totalPages)} />
    </>
  );
}

async function BookingsTab({ page }: { page: number }) {
  const result = await loadMyAppointments(page);
  if (result.status === "ready" && result.bookings.length === 0 && page > 1) redirect(accountTabHref("bookings", 1));

  if (result.status !== "ready") {
    return (
      <div className="mt-10">
        <ErrorState page title="We could not load your bookings" retry={<RetryButton />}>
          Nothing was lost.
        </ErrorState>
      </div>
    );
  }
  return (
    <>
      <BookingHistory bookings={result.bookings} />
      <OrderPager noun="bookings" {...pagerFor(page, result.totalPages, (n) => accountTabHref("bookings", n))} />
    </>
  );
}
