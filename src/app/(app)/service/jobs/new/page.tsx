"use client";

import { PageHeader } from "@/components/ui/misc";
import { ServiceJobForm } from "@/components/service/service-job-form";

export default function NewServiceJobPage() {
  return (
    <div>
      <PageHeader
        title="Receive device"
        description="Record the customer, device, accessories and complaint, then print the receiving copy."
        breadcrumbs={[{ label: "Service" }, { label: "Service jobs", href: "/service/jobs" }, { label: "Receive" }]}
      />
      <ServiceJobForm />
    </div>
  );
}
