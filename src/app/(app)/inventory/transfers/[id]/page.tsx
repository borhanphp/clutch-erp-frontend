"use client";

import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Ban, Pencil, PackageCheck, Send, Store, Trash2, Warehouse } from "lucide-react";
import { http } from "@/lib/api";
import { date, dateTime, money, qty } from "@/lib/format";
import { useApiMutation, usePermissions, useScopedQuery, useTransientState } from "@/lib/hooks";
import type { Branch, StockTransfer } from "@/lib/types";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader, DetailRow } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/overlay";
import { PageHeader, Skeleton } from "@/components/ui/misc";
import { StatusStepper } from "@/components/inventory/status-stepper";
import { ProductCell, useBranchLookup } from "@/components/inventory/bits";

type Action = "dispatch" | "receive" | "cancel" | "delete" | null;

export default function TransferDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const permissions = usePermissions();
  const accessible = useBranchLookup();
  const [action, setAction] = useTransientState<Action>(null);

  const { data: transfer, isLoading } = useScopedQuery(["transfers", "detail", id], () => http.get<StockTransfer>(`transfers/${id}`));

  const run = useApiMutation(
    (kind: Exclude<Action, null>): Promise<unknown> =>
      kind === "delete" ? http.delete<{ message: string }>(`transfers/${id}`) : http.post<StockTransfer>(`transfers/${id}/${kind}`),
    {
      invalidate: [["transfers"], ["stock"], ["movements"], ["dashboard"], ["products"]],
      success: (_, kind) =>
        ({ dispatch: "Transfer dispatched — stock is in transit", receive: "Transfer received", cancel: "Transfer cancelled", delete: "Draft deleted" })[kind],
      onSuccess: (_, kind) => {
        setAction(null);
        if (kind === "delete") router.push("/inventory/transfers");
      },
    },
  );

  if (isLoading || !transfer) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  const items = transfer.items ?? [];
  const totalUnits = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalValue = items.reduce((sum, i) => sum + i.quantity * i.unit_cost, 0);
  const canSource = accessible.has(transfer.from_branch_id);
  const canDestination = accessible.has(transfer.to_branch_id);
  const stepIndex = { draft: 0, in_transit: 1, received: 2, cancelled: transfer.dispatched_at ? 1 : 0 }[transfer.status];

  const confirmCopy: Record<Exclude<Action, null>, { title: string; message: string; label: string; tone: "danger" | "primary" }> = {
    dispatch: {
      title: "Dispatch transfer?",
      message: `${qty(totalUnits)} units will be deducted from ${transfer.from_branch?.name} now and stay in transit until received.`,
      label: "Dispatch",
      tone: "primary",
    },
    receive: {
      title: "Receive transfer?",
      message: `${qty(totalUnits)} units will be added to ${transfer.to_branch?.name} at their source cost.`,
      label: "Receive goods",
      tone: "primary",
    },
    cancel: {
      title: "Cancel transfer?",
      message:
        transfer.status === "in_transit"
          ? `The goods have already left ${transfer.from_branch?.name}. Cancelling returns all ${qty(totalUnits)} units to the source branch.`
          : "This draft will be marked as cancelled.",
      label: "Cancel transfer",
      tone: "danger",
    },
    delete: { title: "Delete draft?", message: "This draft transfer will be permanently deleted.", label: "Delete", tone: "danger" },
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={transfer.number}
        meta={<StatusBadge status={transfer.status} />}
        description={`Created ${dateTime(transfer.created_at)}${transfer.creator ? ` by ${transfer.creator.name}` : ""}`}
        breadcrumbs={[{ label: "Transfers", href: "/inventory/transfers" }, { label: transfer.number }]}
        actions={
          <>
            {transfer.status === "draft" && canSource && (
              <>
                <Button variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => setAction("delete")}>
                  Delete
                </Button>
                <ButtonLink href={`/inventory/transfers/${transfer.id}/edit`} variant="secondary" icon={<Pencil className="h-4 w-4" />}>
                  Edit
                </ButtonLink>
                <Button icon={<Send className="h-4 w-4" />} onClick={() => setAction("dispatch")}>
                  Dispatch
                </Button>
              </>
            )}
            {transfer.status === "in_transit" && (
              <>
                {canSource && permissions.manageInventory && (
                  <Button variant="secondary" icon={<Ban className="h-4 w-4" />} onClick={() => setAction("cancel")}>
                    Cancel & return
                  </Button>
                )}
                {canDestination && (
                  <Button variant="success" icon={<PackageCheck className="h-4 w-4" />} onClick={() => setAction("receive")}>
                    Receive goods
                  </Button>
                )}
              </>
            )}
          </>
        }
      />

      <Card>
        <CardBody className="pt-6">
          <StatusStepper
            steps={[
              { key: "draft", label: "Draft", caption: date(transfer.created_at) },
              { key: "transit", label: "In transit", caption: transfer.dispatched_at ? dateTime(transfer.dispatched_at) : null },
              { key: "received", label: "Received", caption: transfer.received_at ? dateTime(transfer.received_at) : null },
            ]}
            current={stepIndex}
            complete={transfer.status === "received"}
            cancelled={transfer.status === "cancelled"}
          />
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <div className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-[1fr_auto_1fr]">
            <BranchCard label="From" branch={transfer.from_branch} />
            <span className="mx-auto flex h-10 w-10 items-center justify-center self-center rounded-full bg-brand text-on-brand">
              <ArrowRight className="h-5 w-5 rotate-90 md:rotate-0" />
            </span>
            <BranchCard label="To" branch={transfer.to_branch} />
          </div>

          <Card>
            <CardHeader title="Items" description={`${items.length} lines · ${qty(totalUnits)} units`} />
            <div className="overflow-x-auto">
              <table className="w-full table-stack text-sm">
                <thead>
                  <tr className="border-y border-line bg-surface-2/70 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    <th className="px-5 py-2.5 text-left">Product</th>
                    <th className="px-4 py-2.5 text-right">Quantity</th>
                    <th className="px-4 py-2.5 text-right">Unit cost</th>
                    <th className="px-5 py-2.5 text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-b border-line last:border-0">
                      <td className="px-5 py-3">
                        <ProductCell name={item.product?.name} sku={item.product?.sku} />
                      </td>
                      <td className="tabular px-4 py-3 text-right font-semibold">{qty(item.quantity, item.product?.unit?.short_name)}</td>
                      <td className="tabular px-4 py-3 text-right text-ink-2">{transfer.dispatched_at ? money(item.unit_cost) : "—"}</td>
                      <td className="tabular px-5 py-3 text-right font-semibold">{transfer.dispatched_at ? money(item.quantity * item.unit_cost) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
                {transfer.dispatched_at && (
                  <tfoot>
                    <tr className="border-t border-line bg-surface-2/70">
                      <td className="px-5 py-3 text-sm font-semibold">Total</td>
                      <td className="tabular px-4 py-3 text-right font-semibold">{qty(totalUnits)}</td>
                      <td />
                      <td className="tabular px-5 py-3 text-right font-bold">{money(totalValue)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            {!transfer.dispatched_at && (
              <p className="border-t border-line px-5 py-3 text-xs text-muted">Unit costs are captured from the source branch when the transfer is dispatched.</p>
            )}
          </Card>
        </div>

        <Card className="h-fit">
          <CardHeader title="Details" />
          <CardBody>
            <dl className="divide-y divide-line">
              <DetailRow label="Transfer date">{date(transfer.transfer_date)}</DetailRow>
              <DetailRow label="Created by">{transfer.creator?.name ?? "—"}</DetailRow>
              <DetailRow label="Dispatched">{transfer.dispatched_at ? dateTime(transfer.dispatched_at) : "—"}</DetailRow>
              <DetailRow label="Received">{transfer.received_at ? dateTime(transfer.received_at) : "—"}</DetailRow>
              <DetailRow label="Received by">{transfer.receiver?.name ?? "—"}</DetailRow>
              <DetailRow label="Value">{transfer.dispatched_at ? money(totalValue) : "—"}</DetailRow>
            </dl>
            {transfer.notes && (
              <div className="mt-4 rounded-xl bg-surface-2 p-3.5">
                <p className="text-xs font-semibold text-muted">Notes</p>
                <p className="mt-1 text-sm whitespace-pre-line">{transfer.notes}</p>
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      {action && (
        <ConfirmDialog
          open
          onClose={() => setAction(null)}
          onConfirm={() => run.mutate(action)}
          loading={run.isPending}
          title={confirmCopy[action].title}
          message={confirmCopy[action].message}
          confirmLabel={confirmCopy[action].label}
          tone={confirmCopy[action].tone}
        />
      )}
    </div>
  );
}

function BranchCard({ label, branch }: { label: string; branch?: Partial<Branch> & { name: string; code: string } }) {
  const Icon = branch?.type === "warehouse" ? Warehouse : Store;
  return (
    <Card className="h-full p-5">
      <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">{label}</p>
      <div className="mt-2 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <Icon className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-semibold">{branch?.name ?? "—"}</p>
          <p className="font-mono text-xs text-muted">{branch?.code}</p>
          {(branch?.address || branch?.city) && <p className="mt-1 text-xs text-muted">{[branch.address, branch.city].filter(Boolean).join(", ")}</p>}
        </div>
      </div>
    </Card>
  );
}
