"use client";

import { PartnerPage } from "@/components/partners/partner-page";

export default function CustomersPage() {
  return (
    <PartnerPage
      config={{
        resource: "customers",
        title: "Customers",
        singular: "Customer",
        description: "Accounts you sell to, with their terms and sales history.",
        countKey: "sales_orders_count",
        sumKey: "sales_orders_sum_total",
        countLabel: "Orders",
        sumLabel: "Total revenue",
        documentsLabel: "sales orders",
        documentHref: (id) => `/sales/orders/${id}`,
        breadcrumb: "Sales",
      }}
    />
  );
}
