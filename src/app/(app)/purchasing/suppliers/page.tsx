"use client";

import { PartnerPage } from "@/components/partners/partner-page";

export default function SuppliersPage() {
  return (
    <PartnerPage
      config={{
        resource: "suppliers",
        title: "Suppliers",
        singular: "Supplier",
        description: "Vendors you buy stock from, with their terms and purchasing history.",
        countKey: "purchase_orders_count",
        sumKey: "purchase_orders_sum_total",
        countLabel: "Orders",
        sumLabel: "Total spend",
        documentsLabel: "purchase orders",
        documentHref: (id) => `/purchasing/orders/${id}`,
        breadcrumb: "Purchasing",
      }}
    />
  );
}
