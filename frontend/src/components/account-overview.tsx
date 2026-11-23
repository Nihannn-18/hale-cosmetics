import Link from "next/link";
import type { ReactNode } from "react";

import { LogoutButton } from "@/components/auth-forms";
import { accountTabHref, type AccountTab } from "@/lib/my-appointments";

const TABS: { tab: AccountTab; label: string }[] = [
  { tab: "orders", label: "Orders" },
  { tab: "bookings", label: "Bookings" },
];

// The top of the account page (Public-v2-Booking, "Account"): the heading, who is signed in with a way to sign out, the two tabs (Orders and
// Bookings) on a line, then the list. The tabs are links to the page with ?tab= in the address, so each list is built on the server and the
// back button works. The board's tab counts are not shown: the API sends a page at a time, so a count would be a figure the page made up.
export function AccountOverview({ email, tab, children }: { email: string; tab: AccountTab; children: ReactNode }) {
  return (
    <div className="font-ui">
      <h1 className="t-h1">Your account</h1>
      <p className="mt-3.5 text-[17px] font-light leading-[27px] text-ink-2">
        {`Signed in as ${email} · `}
        <LogoutButton redirectTo="/shop" className="link-draw inline-flex items-center font-normal text-ink focus-visible:focus-ring pointer-coarse:min-h-11">
          Sign out
        </LogoutButton>
      </p>
      <nav aria-label="Account sections" className="mt-[38px] flex gap-7 border-b border-line-1">
        {TABS.map((item) => (
          <Link
            key={item.tab}
            href={accountTabHref(item.tab, 1)}
            aria-current={item.tab === tab ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center border-b-2 px-0.5 pb-3.5 text-[18px] transition-colors duration-(--t-state) ease-linear focus-visible:focus-ring ${
              item.tab === tab ? "border-ink font-semibold text-ink" : "border-transparent font-medium text-ink-3 hover:text-ink"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
