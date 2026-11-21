import Link from "next/link";
import type { ReactNode } from "react";

import { accountTabHref, type AccountTab } from "@/lib/my-appointments";

const TABS: { tab: AccountTab; label: string }[] = [
  { tab: "orders", label: "Orders" },
  { tab: "bookings", label: "Bookings" },
];

// The top of the account page, as the Account design draws it: the name and the contact line, the two tabs (Orders and
// Bookings), then the list. The tabs are links to the page with ?tab= in the address, so each list is built on the server and
// the back button works.
export function AccountOverview({
  name,
  email,
  tab,
  children,
}: {
  name: string;
  email: string;
  tab: AccountTab;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="font-display text-[length:clamp(32px,4vw,50px)] font-light">{name}</h1>
        <div className="text-[13px] text-espresso-900/68">{email}</div>
      </div>
      <nav aria-label="Account sections" className="mt-8 flex gap-7 border-b border-espresso-900/12">
        {TABS.map((item) => (
          <Link
            key={item.tab}
            href={accountTabHref(item.tab, 1)}
            aria-current={item.tab === tab ? "page" : undefined}
            className={`-mb-px inline-flex min-h-11 items-center border-b-[1.5px] pb-3 text-[12px] uppercase tracking-[0.14em] transition-colors duration-(--motion-micro) ease-hale ${
              item.tab === tab ? "border-champagne-500 text-espresso-900" : "border-transparent text-espresso-900/68 hover:text-espresso-900"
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
