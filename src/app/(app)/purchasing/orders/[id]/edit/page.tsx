"use client";

import { useParams } from "next/navigation";
import { http } from "@/lib/api";
import { useScopedQuery } from "@/lib/hooks";
import type { PurchaseOrder } from "@/lib/types";
import { ButtonLink } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { DocumentSkeleton, ErrorBanner } from "@/components/documents/parts";
import { PurchaseOrderForm } from "@/components/purchasing/purchase-order-form";
import { Lock } from "lucide-react";

export default function EditPurchaseOrderPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, isLoading } = useScopedQuery(["purchase-orders", "detail", id], () => http.get<PurchaseOrder>(`purchase-orders/${id}`), {
    placeholderData: undefined,
  });

  if (isLoading) return <DocumentSkeleton />;
  if (error || !data) return <ErrorBanner message={error?.message ?? "Purchase order not found."} />;

  return (
    <div>
      <PageHeader
        title={`Edit ${data.number}`}
        meta={<StatusBadge status={data.status} />}
        breadcrumbs={[
          { label: "Purchasing" },
          { label: "Purchase orders", href: "/purchasing/orders" },
          { label: data.number, href: `/purchasing/orders/${data.id}` },
          { label: "Edit" },
        ]}
      />
      {data.status === "draft" ? (
        <PurchaseOrderForm key={data.id} order={data} />
      ) : (
        <Card>
          <EmptyState
            icon={<Lock className="h-6 w-6" />}
            title="This order can no longer be edited"
            description="Only draft purchase orders can be changed. Cancel it and raise a new order if something needs to change."
            action={
              <ButtonLink href={`/purchasing/orders/${data.id}`} variant="secondary">
                Back to order
              </ButtonLink>
            }
          />
        </Card>
      )}
    </div>
  );
}
