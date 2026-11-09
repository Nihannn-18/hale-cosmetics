import type { Metadata } from "next";

import { ServiceForm } from "@/components/service-form";

export const metadata: Metadata = { title: "New service" };

export default function NewServicePage() {
  return <ServiceForm />;
}
