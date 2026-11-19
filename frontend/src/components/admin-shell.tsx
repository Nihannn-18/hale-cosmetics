import Image from "next/image";
import type { ReactNode } from "react";

import { AdminNav, AdminTitle } from "@/components/admin-nav";
import { LogoutButton } from "@/components/auth-forms";

// The owner dashboard's frame: a side menu, a top bar and the page. It is denser and quieter than the shop and
// has no 3D. The menu is 184px wide up to 1100px and 232px beyond, as in the design.
export function AdminShell({ today, children }: { today: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-1 leading-[normal] md:grid-cols-[184px_minmax(0,1fr)] min-[1100px]:grid-cols-[232px_minmax(0,1fr)]">
      {/* From 768 px a side menu, as in the design. On a phone it would take half the width, so the menu goes above the page instead:
          the logo and Sign out on one line and the pages in a row under them that scrolls sideways inside itself. */}
      <aside className="border-b border-hairline bg-sand-50 px-[14px] py-3 md:sticky md:top-0 md:h-screen md:overflow-y-auto md:border-b-0 md:border-r md:py-5">
        <div className="flex items-center justify-between md:block">
          <div className="px-2 md:pb-5">
            <Image src="/logo.png" alt="HALE" width={366} height={135} className="h-5 w-auto" />
          </div>
          <LogoutButton
            redirectTo="/admin/login"
            className="flex min-h-11 items-center px-[10px] text-[13px] text-espresso-900/68 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-900 md:order-last md:mt-6 md:min-h-10"
          >
            Sign out
          </LogoutButton>
        </div>
        <AdminNav />
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-5 border-b border-hairline bg-ivory/96 px-[clamp(18px,3vw,36px)] py-[14px]">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[0.2em] text-espresso-900/68">Owner</div>
            <AdminTitle />
          </div>
          <div className="text-[12px] text-espresso-900/68">{today}</div>
        </header>
        <main className="p-[clamp(20px,3vw,36px)]">{children}</main>
      </div>
    </div>
  );
}
