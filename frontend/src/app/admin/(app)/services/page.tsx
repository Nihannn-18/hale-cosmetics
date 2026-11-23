import type { Metadata } from "next";

import { AdminLoadError } from "@/components/admin-load-error";
import { AdminServiceList } from "@/components/admin-service-list";
import { FlashNotice } from "@/components/flash-notice";
import { parseServiceShow, savedNotice } from "@/lib/admin-catalogue";
import { loadAdminServices } from "@/lib/admin-load";

export const metadata: Metadata = { title: "Services" };

// The owner's services, the consultation included, in the three views the board draws (?show=live or withdrawn), each opening its form.
export default async function ServicesPage({ searchParams }: PageProps<"/admin/services">) {
  const [result, params] = await Promise.all([loadAdminServices(), searchParams]);
  if (result.status !== "ready") return <AdminLoadError title="We could not load the services" />;

  const notice = savedNotice("Service", params.saved);
  return (
    <>
      {notice ? <FlashNotice message={notice} /> : null}
      <AdminServiceList services={result.services} show={parseServiceShow(params.show)} />
    </>
  );
}
