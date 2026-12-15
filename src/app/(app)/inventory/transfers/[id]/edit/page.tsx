"use client";

import { useParams } from "next/navigation";
import { http } from "@/lib/api";
import { useScopedQuery } from "@/lib/hooks";
import type { StockTransfer } from "@/lib/types";
import { Card } from "@/components/ui/card";
import { PageHeader, Skeleton } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";
import { TransferForm } from "@/components/inventory/transfer-form";

export default function EditTransferPage() {
  const { id } = useParams<{ id: string }>();
  const { data, isLoading } = useScopedQuery(["transfers", "detail", id], () => http.get<StockTransfer>(`transfers/${id}`));

  return (
    <div>
      <PageHeader
        title={data ? `Edit ${data.number}` : "Edit transfer"}
        breadcrumbs={[{ label: "Transfers", href: "/inventory/transfers" }, { label: data?.number ?? "…", href: `/inventory/transfers/${id}` }, { label: "Edit" }]}
      />
      {isLoading || !data ? (
        <Skeleton className="h-96 w-full rounded-2xl" />
      ) : data.status !== "draft" ? (
        <Card className="p-8 text-center">
          <p className="font-semibold">Only draft transfers can be edited.</p>
          <ButtonLink href={`/inventory/transfers/${id}`} variant="secondary" className="mt-4">
            Back to transfer
          </ButtonLink>
        </Card>
      ) : (
        <TransferForm key={data.id} transfer={data} />
      )}
    </div>
  );
}
