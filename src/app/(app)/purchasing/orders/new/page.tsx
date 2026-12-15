"use client";

import { PageHeader } from "@/components/ui/misc";
import { PurchaseOrderForm } from "@/components/purchasing/purchase-order-form";

export default function NewPurchaseOrderPage() {
  return (
    <div>
      <PageHeader
        title="New purchase order"
        description="Build the order, save it as a draft, then send it to your supplier."
        breadcrumbs={[{ label: "Purchasing" }, { label: "Purchase orders", href: "/purchasing/orders" }, { label: "New" }]}
      />
      <PurchaseOrderForm />
    </div>
  );
}
