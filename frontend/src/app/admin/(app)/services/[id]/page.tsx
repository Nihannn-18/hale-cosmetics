import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminLoadError } from "@/components/admin-load-error";
import { ServiceForm } from "@/components/service-form";
import { loadAdminService } from "@/lib/admin-load";
import { parseProductId } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Edit service" };

export default async function EditServicePage({ params }: PageProps<"/admin/services/[id]">) {
  // A service id is a whole number like a product id, so the same strict check applies.
  const id = parseProductId((await params).id);
  if (id === null) notFound();

  const service = await loadAdminService(id);
  if (service.status === "missing") notFound();
  if (service.status !== "ready") {
    return <AdminLoadError title="We could not load this service" />;
  }
  return <ServiceForm service={service.service} />;
}
