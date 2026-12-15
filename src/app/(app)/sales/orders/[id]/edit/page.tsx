"use client";

import { useParams } from "next/navigation";
import { Lock } from "lucide-react";
import { http } from "@/lib/api";
import { useScopedQuery } from "@/lib/hooks";
import type { SalesOrder } from "@/lib/types";
import { ButtonLink } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { DocumentSkeleton, ErrorBanner } from "@/components/documents/parts";
import { SalesOrderForm } from "@/components/sales/sales-order-form";

export default function EditSalesOrderPage() {
  const { id } = useParams<{ id: string }>();
  const { data, error, isLoading } = useScopedQuery(["sales-orders", "detail", id], () => http.get<SalesOrder>(`sales-orders/${id}`), {
    placeholderData: undefined,
  });

  if (isLoading) return <DocumentSkeleton />;
  if (error || !data) return <ErrorBanner message={error?.message ?? "Sales order not found."} />;

  return (
    <div>
      <PageHeader
        title={`Edit ${data.number}`}
        meta={<StatusBadge status={data.status} />}
        breadcrumbs={[
          { label: "Sales" },
          { label: "Sales orders", href: "/sales/orders" },
          { label: data.number, href: `/sales/orders/${data.id}` },
          { label: "Edit" },
        ]}
      />
      {data.status === "draft" ? (
        <SalesOrderForm key={data.id} order={data} />
      ) : (
        <Card>
          <EmptyState
            icon={<Lock className="h-6 w-6" />}
            title="This order can no longer be edited"
            description="Only draft sales orders can be changed."
            action={
              <ButtonLink href={`/sales/orders/${data.id}`} variant="secondary">
                Back to order
              </ButtonLink>
            }
          />
        </Card>
      )}
    </div>
  );
}
