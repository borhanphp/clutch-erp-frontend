"use client";

import { PageHeader } from "@/components/ui/misc";
import { SalesOrderForm } from "@/components/sales/sales-order-form";

export default function NewSalesOrderPage() {
  return (
    <div>
      <PageHeader
        title="New sales order"
        description="Add products, check availability at the branch, then save as a draft."
        breadcrumbs={[{ label: "Sales" }, { label: "Sales orders", href: "/sales/orders" }, { label: "New" }]}
      />
      <SalesOrderForm />
    </div>
  );
}
