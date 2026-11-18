import type { ReactNode } from "react";

// The top of the account page, as the Account design draws it: the name and the contact line, then the list under a tab
// style label. Only Orders for now: the design's Bookings tab arrives when bookings do.
export function AccountOverview({ name, email, children }: { name: string; email: string; children: ReactNode }) {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <h1 className="font-display text-[length:clamp(32px,4vw,50px)] font-light">{name}</h1>
        <div className="text-[13px] text-espresso-900/60">{email}</div>
      </div>
      <div className="mt-8 flex gap-7 border-b border-espresso-900/12">
        <h2 className="-mb-px border-b-[1.5px] border-champagne-500 pb-3 text-[12px] uppercase tracking-[0.14em] text-espresso-900">
          Orders
        </h2>
      </div>
      {children}
    </div>
  );
}
