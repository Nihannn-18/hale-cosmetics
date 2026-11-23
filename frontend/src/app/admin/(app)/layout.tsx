import { redirect } from "next/navigation";

import { AdminShell } from "@/components/admin-shell";
import { formatToday } from "@/lib/admin-nav";
import { currentSession } from "@/lib/current-session";

// Every dashboard page is behind this check: only the owner gets in. The API checks the role on every admin
// request as well (and is the real lock), so this is the friendly front door, not the only door.
export default async function DashboardLayout({ children }: LayoutProps<"/admin">) {
  const session = await currentSession();
  if (session?.role !== "OWNER") redirect("/admin/login");

  return (
    <AdminShell today={formatToday(new Date())} owner={session.email}>
      {children}
    </AdminShell>
  );
}
