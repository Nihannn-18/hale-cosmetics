import { redirect } from "next/navigation";

import { AdminShell } from "@/components/admin-shell";
import { loadAdminSummary } from "@/lib/admin-load";
import { formatToday } from "@/lib/admin-nav";
import { currentSession } from "@/lib/current-session";

// Every dashboard page is behind this check: only the owner gets in. The API checks the role on every admin
// request as well (and is the real lock), so this is the friendly front door, not the only door.
export default async function DashboardLayout({ children }: LayoutProps<"/admin">) {
  const session = await currentSession();
  if (session?.role !== "OWNER") redirect("/admin/login");

  // The counts beside the menu start as what the server reads now; the menu asks again as the owner moves about (lib/use-menu-summary.ts).
  const summary = await loadAdminSummary();

  return (
    <AdminShell today={formatToday(new Date())} owner={session.email} summary={summary.status === "ready" ? summary.summary : null}>
      {children}
    </AdminShell>
  );
}
