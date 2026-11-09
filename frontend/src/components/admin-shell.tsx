import Image from "next/image";
import type { ReactNode } from "react";

import { AdminNav, AdminTitle } from "@/components/admin-nav";
import { LogoutButton } from "@/components/auth-forms";

// The owner dashboard's frame: a side menu, a top bar and the page. It is denser and quieter than the shop and
// has no 3D. The menu is 184px wide up to 1100px and 232px beyond, as in the design.
export function AdminShell({ today, children }: { today: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen grid-cols-[184px_minmax(0,1fr)] leading-[normal] min-[1100px]:grid-cols-[232px_minmax(0,1fr)]">
      <aside className="sticky top-0 h-screen overflow-y-auto border-r border-hairline bg-sand-50 px-[14px] py-5">
        <div className="px-2 pb-5">
          <Image src="/logo.png" alt="HALE" width={366} height={135} className="h-5 w-auto" />
        </div>
        <AdminNav />
        <LogoutButton
          redirectTo="/admin/login"
          className="mt-6 flex min-h-10 items-center px-[10px] text-[13px] text-espresso-900/50 transition-colors duration-(--motion-micro) ease-hale hover:text-champagne-700"
        >
          Sign out
        </LogoutButton>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-5 border-b border-hairline bg-ivory/96 px-[clamp(18px,3vw,36px)] py-[14px]">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[0.2em] text-espresso-900/45">Owner</div>
            <AdminTitle />
          </div>
          <div className="text-[12px] text-espresso-900/55">{today}</div>
        </header>
        <main className="p-[clamp(20px,3vw,36px)]">{children}</main>
      </div>
    </div>
  );
}
