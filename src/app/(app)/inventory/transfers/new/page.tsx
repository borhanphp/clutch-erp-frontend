"use client";

import { PageHeader } from "@/components/ui/misc";
import { TransferForm } from "@/components/inventory/transfer-form";

export default function NewTransferPage() {
  return (
    <div>
      <PageHeader
        title="New transfer"
        description="Create a draft, then dispatch it to take stock out of the source branch."
        breadcrumbs={[{ label: "Transfers", href: "/inventory/transfers" }, { label: "New" }]}
      />
      <TransferForm />
    </div>
  );
}
