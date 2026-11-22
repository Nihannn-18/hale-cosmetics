import { notFound } from "next/navigation";

// Any address under /admin that is not one of the dashboard's pages (an old link, a mistyped path). Without this, Next answers it with the
// site's own 404 outside the dashboard; here it is the dashboard's 404, inside the frame, with the menu still there to leave by.
export default function UnknownDashboardPage() {
  notFound();
}
