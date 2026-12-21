"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Ban, Building2, ClipboardCheck, PackageCheck, Pencil, Printer, Send, Tag, Trash2, Truck } from "lucide-react";
import { http } from "@/lib/api";
import { date, dateTime, money, qty } from "@/lib/format";
import { useApiMutation, usePermissions, useScopedQuery, useTransientState } from "@/lib/hooks";
import type { PurchaseOrder, PurchaseOrderItem, StockMovement } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { SourceBadge, StatusBadge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/form";
import { PageHeader, ProgressBar } from "@/components/ui/misc";
import { ConfirmDialog, Modal } from "@/components/ui/overlay";
import {
  CellInput,
  DocumentSkeleton,
  ErrorBanner,
  InfoCard,
  InfoLine,
  StatusStepper,
  Timeline,
  TotalsList,
  n,
  type TimelineEvent,
} from "@/components/documents/parts";

type Confirm = "delete" | "cancel" | "order" | null;

const INVALIDATE = [["purchase-orders"], ["stock"], ["dashboard"], ["movements"], ["products"], ["suppliers"]];

export default function PurchaseOrderPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const permissions = usePermissions();
  const [confirm, setConfirm] = useTransientState<Confirm>(null);
  const [receiving, setReceiving] = useTransientState(false);

  const { data: order, error, isLoading } = useScopedQuery(["purchase-orders", "detail", id], () => http.get<PurchaseOrder>(`purchase-orders/${id}`), {
    placeholderData: undefined,
  });

  const action = useApiMutation((path: "order" | "cancel") => http.post<PurchaseOrder>(`purchase-orders/${id}/${path}`), {
    invalidate: INVALIDATE,
    success: (result, path) => (path === "order" ? `${result.number} marked as ordered` : `${result.number} cancelled`),
    onSuccess: () => setConfirm(null),
  });

  const remove = useApiMutation(() => http.delete(`purchase-orders/${id}`), {
    invalidate: INVALIDATE,
    success: "Draft deleted",
    onSuccess: () => router.push("/purchasing/orders"),
  });

  if (isLoading) return <DocumentSkeleton />;
  if (error || !order) return <ErrorBanner message={error?.message ?? "Purchase order not found."} />;

  const items = order.items ?? [];
  const ordered = items.reduce((sum, item) => sum + item.quantity, 0);
  const received = items.reduce((sum, item) => sum + item.received_quantity, 0);
  const stepIndex = { draft: 0, ordered: 1, partial: 1, received: 2, cancelled: 0 }[order.status];

  return (
    <div className="space-y-6">
      <PageHeader
        title={<span className="font-mono">{order.number}</span>}
        meta={
          <>
            <StatusBadge status={order.status} />
            <SourceBadge source={order.source} />
          </>
        }
        description={`${order.supplier?.name ?? "Supplier"} → ${order.branch?.name ?? "Branch"} · ${money(order.total)}`}
        breadcrumbs={[{ label: "Purchasing" }, { label: "Purchase orders", href: "/purchasing/orders" }, { label: order.number }]}
        actions={
          <>
            <Button variant="ghost" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print
            </Button>
            {received > 0 && (
              <ButtonLink href={`/catalog/labels?items=${labelItems(items)}`} variant="ghost" icon={<Tag className="h-4 w-4" />}>
                Labels for received
              </ButtonLink>
            )}
            {order.status === "draft" && (
              <>
                <Button variant="ghost" className="text-red-600 hover:bg-red-500/10" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirm("delete")}>
                  Delete
                </Button>
                <ButtonLink href={`/purchasing/orders/${order.id}/edit`} variant="secondary" icon={<Pencil className="h-4 w-4" />}>
                  Edit
                </ButtonLink>
              </>
            )}
            {["draft", "ordered"].includes(order.status) && permissions.manageInventory && (
              <Button variant="secondary" icon={<Ban className="h-4 w-4" />} onClick={() => setConfirm("cancel")}>
                Cancel order
              </Button>
            )}
            {order.status === "draft" && permissions.manageInventory && (
              <Button icon={<Send className="h-4 w-4" />} onClick={() => setConfirm("order")}>
                Mark as ordered
              </Button>
            )}
            {["ordered", "partial"].includes(order.status) && (
              <Button variant="success" icon={<PackageCheck className="h-4 w-4" />} onClick={() => setReceiving(true)}>
                Receive goods
              </Button>
            )}
          </>
        }
      />

      <Card>
        <CardBody className="pt-5">
          <StatusStepper
            cancelled={order.status === "cancelled"}
            current={stepIndex}
            steps={[
              { key: "draft", label: "Draft", description: date(order.created_at) },
              {
                key: "ordered",
                label: order.status === "partial" ? "Partially received" : "Ordered",
                description: order.ordered_at ? date(order.ordered_at) : "Not sent yet",
              },
              { key: "received", label: "Received", description: order.received_at ? date(order.received_at) : `${qty(received)} of ${qty(ordered)} units` },
            ]}
          />
          {order.status === "cancelled" && (
            <p className="mt-4 rounded-xl bg-red-500/5 px-4 py-2.5 text-sm font-medium text-red-600 dark:text-red-400">
              This order was cancelled and no longer affects stock.
            </p>
          )}
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader
              title="Items"
              description={`${items.length} line${items.length === 1 ? "" : "s"} · ${qty(received)} of ${qty(ordered)} units received`}
              icon={<ClipboardCheck className="h-[18px] w-[18px]" />}
            />
            <div className="overflow-x-auto">
              <table className="table-stack w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-y border-line bg-surface-2/70 text-[11px] font-semibold tracking-wider text-muted uppercase">
                    <th className="px-5 py-2.5 text-left">Product</th>
                    <th className="px-3 py-2.5 text-left">Received</th>
                    <th className="px-3 py-2.5 text-right">Unit cost</th>
                    <th className="px-3 py-2.5 text-right">Tax</th>
                    <th className="px-5 py-2.5 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const complete = item.received_quantity >= item.quantity;
                    return (
                      <tr key={item.id} className="border-b border-line last:border-0">
                        <td className="px-5 py-3">
                          <p className="font-medium text-ink">{item.product?.name}</p>
                          <p className="font-mono text-[11px] text-muted">{item.product?.sku}</p>
                        </td>
                        <td className="w-48 px-3 py-3">
                          <div className="w-40 md:w-auto">
                          <p className="tabular whitespace-nowrap text-xs">
                            <span className={cn("font-semibold", complete ? "text-emerald-600 dark:text-emerald-400" : "text-ink")}>{qty(item.received_quantity)}</span>
                            <span className="text-muted"> / {qty(item.quantity, item.product?.unit?.short_name)}</span>
                          </p>
                          <ProgressBar className="mt-1.5" value={item.received_quantity} max={item.quantity} tone={complete ? "green" : "brand"} />
                          </div>
                        </td>
                        <td className="tabular px-3 py-3 text-right text-ink-2">{money(item.unit_cost)}</td>
                        <td className="tabular px-3 py-3 text-right text-ink-2">{item.tax_rate}%</td>
                        <td className="tabular px-5 py-3 text-right font-semibold">{money(item.line_total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end border-t border-line bg-surface-2/50 px-5 py-4">
              <div className="w-full max-w-xs">
                <TotalsList
                  rows={[
                    { label: "Subtotal", value: money(order.subtotal) },
                    { label: "Tax", value: money(order.tax_total) },
                    { label: "Shipping", value: money(order.shipping) },
                    { label: "Total", value: money(order.total), strong: true },
                  ]}
                />
              </div>
            </div>
          </Card>

          {order.notes && (
            <Card>
              <CardHeader title="Notes" />
              <CardBody className="text-sm whitespace-pre-line text-ink-2">{order.notes}</CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <InfoCard title="Supplier" icon={<Truck className="h-[18px] w-[18px]" />}>
            <p className="pb-1 text-base font-semibold text-ink">{order.supplier?.name}</p>
            <InfoLine label="Email">{order.supplier?.email}</InfoLine>
            <InfoLine label="Phone">{order.supplier?.phone}</InfoLine>
            <InfoLine label="Address">{[order.supplier?.address, order.supplier?.city].filter(Boolean).join(", ")}</InfoLine>
            <InfoLine label="Payment terms">{order.supplier?.payment_terms !== undefined ? `${order.supplier.payment_terms} days` : null}</InfoLine>
            <InfoLine label="Their reference">{order.supplier_reference}</InfoLine>
          </InfoCard>

          <InfoCard title="Delivery" icon={<Building2 className="h-[18px] w-[18px]" />}>
            <p className="pb-1 text-base font-semibold text-ink">
              {order.branch?.name} <span className="font-mono text-xs text-muted">{order.branch?.code}</span>
            </p>
            <InfoLine label="Address">{[order.branch?.address, order.branch?.city].filter(Boolean).join(", ")}</InfoLine>
            <InfoLine label="Order date">{date(order.order_date)}</InfoLine>
            <InfoLine label="Expected">{date(order.expected_date)}</InfoLine>
            <InfoLine label="Raised by">{order.creator?.name ?? (order.source === "auto" ? "Auto-reorder" : "—")}</InfoLine>
          </InfoCard>

          <Card>
            <CardHeader title="Activity" />
            <CardBody>
              <Timeline events={timeline(order)} />
            </CardBody>
          </Card>
        </div>
      </div>

      {receiving && <ReceiveModal order={order} items={items} onClose={() => setReceiving(false)} />}

      <ConfirmDialog
        open={confirm === "delete"}
        onClose={() => setConfirm(null)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title="Delete this draft?"
        message={`${order.number} will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete draft"
      />
      <ConfirmDialog
        open={confirm === "cancel"}
        onClose={() => setConfirm(null)}
        onConfirm={() => action.mutate("cancel")}
        loading={action.isPending}
        title="Cancel purchase order?"
        message={`${order.number} will be marked as cancelled. Nothing has been received yet, so stock is unaffected.`}
        confirmLabel="Cancel order"
      />
      <ConfirmDialog
        open={confirm === "order"}
        tone="primary"
        onClose={() => setConfirm(null)}
        onConfirm={() => action.mutate("order")}
        loading={action.isPending}
        title="Mark as ordered?"
        message={`Confirm that ${order.number} has been sent to ${order.supplier?.name ?? "the supplier"}. The order will be locked for editing and ready to receive.`}
        confirmLabel="Mark as ordered"
      />
    </div>
  );
}

function timeline(order: PurchaseOrder): TimelineEvent[] {
  const events: TimelineEvent[] = [
    { key: "created", title: "Draft created", time: dateTime(order.created_at), description: order.creator ? `by ${order.creator.name}` : order.source === "auto" ? "by auto-reorder when stock hit its reorder point" : undefined, tone: "slate" },
  ];
  if (order.ordered_at) events.push({ key: "ordered", title: "Sent to supplier", time: dateTime(order.ordered_at), tone: "brand" });

  // Group ledger receipts posted together into one event.
  const groups = new Map<string, StockMovement[]>();
  for (const receipt of [...(order.receipts ?? [])].reverse()) {
    const key = receipt.created_at.slice(0, 16);
    groups.set(key, [...(groups.get(key) ?? []), receipt]);
  }
  for (const [key, receipts] of groups) {
    const units = receipts.reduce((sum, r) => sum + r.quantity, 0);
    events.push({
      key: `receipt-${key}`,
      title: `Received ${qty(units)} units`,
      time: dateTime(receipts[0].created_at),
      tone: "green",
      description: (
        <span>
          {receipts.map((r) => r.product?.name).join(", ")}
          {receipts[0].note ? <span className="text-muted"> — {receipts[0].note}</span> : null}
          {receipts[0].user ? <span className="text-muted"> · {receipts[0].user.name}</span> : null}
        </span>
      ),
    });
  }
  if (order.received_at) events.push({ key: "received", title: "Fully received", time: dateTime(order.received_at), tone: "green" });
  if (order.status === "cancelled") events.push({ key: "cancelled", title: "Cancelled", time: "Order closed without receipt", tone: "red" });
  return events;
}

function ReceiveModal({ order, items, onClose }: { order: PurchaseOrder; items: PurchaseOrderItem[]; onClose: () => void }) {
  const outstandingItems = items.filter((item) => item.quantity - item.received_quantity > 0);
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [note, setNote] = useState("");

  const receive = useApiMutation(
    () =>
      http.post<PurchaseOrder>(`purchase-orders/${order.id}/receive`, {
        note: note || null,
        items: outstandingItems.map((item) => ({ id: item.id, quantity: n(quantities[item.id]) })).filter((line) => line.quantity > 0),
      }),
    {
      invalidate: INVALIDATE,
      success: (result) => (result.status === "received" ? `${result.number} fully received` : `Goods received against ${result.number}`),
      onSuccess: onClose,
    },
  );

  const totalUnits = outstandingItems.reduce((sum, item) => sum + n(quantities[item.id]), 0);
  const totalValue = outstandingItems.reduce((sum, item) => sum + n(quantities[item.id]) * item.unit_cost, 0);
  const overReceived = outstandingItems.some((item) => n(quantities[item.id]) > item.quantity - item.received_quantity);

  const fillAll = () => setQuantities(Object.fromEntries(outstandingItems.map((item) => [item.id, String(+(item.quantity - item.received_quantity).toFixed(3))])));

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={`Receive goods · ${order.number}`}
      description={`Book delivered quantities into ${order.branch?.name ?? "the branch"}. Stock and average cost update immediately.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={receive.isPending}>
            Cancel
          </Button>
          <Button
            variant="success"
            icon={<PackageCheck className="h-4 w-4" />}
            loading={receive.isPending}
            disabled={totalUnits <= 0 || overReceived}
            onClick={() => receive.mutate(undefined)}
          >
            Receive {totalUnits > 0 ? `${qty(totalUnits)} units` : ""}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">Enter the quantity that arrived for each line.</p>
          <Button variant="subtle" size="sm" onClick={fillAll}>
            Fill all outstanding
          </Button>
        </div>
        <div className="overflow-hidden rounded-xl border border-line">
          <table className="table-stack w-full text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-2/70 text-[11px] font-semibold tracking-wider text-muted uppercase">
                <th className="px-4 py-2.5 text-left">Product</th>
                <th className="px-3 py-2.5 text-right">Outstanding</th>
                <th className="w-36 px-4 py-2.5 text-right">Receiving</th>
              </tr>
            </thead>
            <tbody>
              {outstandingItems.map((item) => {
                const outstanding = item.quantity - item.received_quantity;
                const value = n(quantities[item.id]);
                const over = value > outstanding;
                return (
                  <tr key={item.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-2.5">
                      <p className="font-medium">{item.product?.name}</p>
                      <p className="font-mono text-[11px] text-muted">
                        {item.product?.sku} · {money(item.unit_cost)} each
                      </p>
                    </td>
                    <td className="tabular px-3 py-2.5 text-right text-ink-2">{qty(outstanding, item.product?.unit?.short_name)}</td>
                    <td className="px-4 py-2.5">
                      <CellInput
                        ariaLabel={`Quantity received for ${item.product?.name}`}
                        value={quantities[item.id] ?? ""}
                        onChange={(v) => setQuantities((q) => ({ ...q, [item.id]: v }))}
                        invalid={over}
                      />
                      {over && <p className="mt-1 text-right text-[11px] font-medium text-red-500">Max {qty(outstanding)}</p>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Delivery note, docket number or comments (optional)" />
        <div className="flex items-center justify-between rounded-xl bg-surface-2 px-4 py-3 text-sm">
          <span className="text-muted">Value added to stock</span>
          <span className="tabular font-bold">{money(totalValue)}</span>
        </div>
        <ErrorBanner message={receive.error?.message} />
      </div>
    </Modal>
  );
}

/** One label per unit received, per product: "id:count,…" for the label page. */
function labelItems(items: PurchaseOrderItem[]): string {
  const counts = new Map<number, number>();
  for (const item of items) counts.set(item.product_id, (counts.get(item.product_id) ?? 0) + Math.ceil(item.received_quantity));
  return [...counts].filter(([, count]) => count > 0).map(([id, count]) => `${id}:${count}`).join(",");
}
