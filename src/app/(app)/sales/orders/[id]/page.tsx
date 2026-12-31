"use client";

import { useParams, useRouter } from "next/navigation";
import { Ban, Building2, CheckCircle2, CircleDollarSign, Globe, PackageCheck, Pencil, Printer, ShoppingBag, Trash2, TrendingUp, Truck, Undo2, UserRound } from "lucide-react";
import { http } from "@/lib/api";
import { date, dateTime, money, percent, qty } from "@/lib/format";
import { useApiMutation, usePermissions, usePrintQueue, useScopedQuery, useTransientState } from "@/lib/hooks";
import type { SalesOrder } from "@/lib/types";
import { cn, paymentMethodLabel, returnLabel } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { PageHeader, ProgressBar } from "@/components/ui/misc";
import { ConfirmDialog } from "@/components/ui/overlay";
import { DocumentSkeleton, ErrorBanner, InfoCard, InfoLine, StatusStepper, Timeline, TotalsList, type TimelineEvent } from "@/components/documents/parts";
import { ACCOUNTS_KEY } from "@/components/accounts/shared";
import { RollPrintArea } from "@/components/documents/print-area";
import { PosReceipt } from "@/components/sales/pos-receipt";
import { ReturnDialog } from "@/components/sales/return-dialog";

type Confirm = "delete" | "cancel" | "confirm" | "fulfil" | "return" | null;

const INVALIDATE = [["sales-orders"], ["stock"], ["dashboard"], ["movements"], ["products"], ["customers"], ["reports"], ACCOUNTS_KEY];

export default function SalesOrderPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const permissions = usePermissions();
  const [confirm, setConfirm] = useTransientState<Confirm>(null);

  const { data: order, error, isLoading } = useScopedQuery(["sales-orders", "detail", id], () => http.get<SalesOrder>(`sales-orders/${id}`), {
    placeholderData: undefined,
  });
  // Till sales reprint their roll receipt; sales orders print the page itself.
  const { printing, active: printActive, print } = usePrintQueue<"receipt">(order !== undefined);

  const action = useApiMutation((path: "confirm" | "fulfil" | "cancel") => http.post<SalesOrder>(`sales-orders/${id}/${path}`), {
    invalidate: INVALIDATE,
    success: (result, path) =>
      path === "confirm" ? `${result.number} confirmed` : path === "fulfil" ? `${result.number} fulfilled — stock deducted` : `${result.number} cancelled`,
    onSuccess: () => setConfirm(null),
  });

  const remove = useApiMutation(() => http.delete(`sales-orders/${id}`), {
    invalidate: INVALIDATE,
    success: "Draft deleted",
    onSuccess: () => router.push("/sales/orders"),
  });

  if (isLoading) return <DocumentSkeleton />;
  if (error || !order) return <ErrorBanner message={error?.message ?? "Sales order not found."} />;

  const items = order.items ?? [];
  const fulfilled = order.status === "fulfilled";
  const returns = order.returns ?? [];
  const revenueExTax = order.subtotal - order.discount_total - returns.reduce((sum, entry) => sum + entry.subtotal, 0);
  const costTotal = order.cost_total - returns.reduce((sum, entry) => sum + entry.cost_total, 0);
  const profit = revenueExTax - costTotal;
  const due = Math.max(0, Math.round((order.total - order.returned_total - order.paid_total) * 100) / 100);
  const canReturn = fulfilled && permissions.manageInventory && items.some((item) => item.quantity - item.returned_quantity > 0.0005);
  const margin = revenueExTax > 0 ? (profit / revenueExTax) * 100 : null;
  const stepIndex = { draft: 0, confirmed: 1, fulfilled: 2, cancelled: 0 }[order.status];
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  const online = order.channel === "online";

  return (
    <>
      <div className={cn("space-y-6", printing && "print:hidden")}>
        <PageHeader
          title={<span className="font-mono">{order.number}</span>}
          meta={
            <>
              <StatusBadge status={order.status} />
              {order.returned_total > 0 && <Badge tone="amber">{returnLabel(order)}</Badge>}
              {online && (
                <Badge tone="blue">
                  <Globe className="h-3 w-3" /> Web shop
                </Badge>
              )}
            </>
          }
          description={`${order.customer?.name ?? order.shipping_name ?? "Walk-in customer"} · ${order.branch?.name ?? ""} · ${money(order.total)}`}
          breadcrumbs={[{ label: "Sales" }, { label: "Sales orders", href: "/sales/orders" }, { label: order.number }]}
          actions={
            <>
              {order.channel === "pos" ? (
                <Button variant="ghost" icon={<Printer className="h-4 w-4" />} onClick={() => print("receipt")}>
                  Print receipt
                </Button>
              ) : (
                <Button variant="ghost" icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
                  Print
                </Button>
              )}
              {canReturn && (
                <Button variant="secondary" icon={<Undo2 className="h-4 w-4" />} onClick={() => setConfirm("return")}>
                  Return items
                </Button>
              )}
              {order.status === "draft" && (
                <>
                  <Button variant="ghost" className="text-red-600 hover:bg-red-500/10" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirm("delete")}>
                    Delete
                  </Button>
                  <ButtonLink href={`/sales/orders/${order.id}/edit`} variant="secondary" icon={<Pencil className="h-4 w-4" />}>
                    Edit
                  </ButtonLink>
                </>
              )}
              {order.status === "confirmed" && permissions.manageInventory && (
                <Button variant="secondary" icon={<Ban className="h-4 w-4" />} onClick={() => setConfirm("cancel")}>
                  Cancel order
                </Button>
              )}
              {order.status === "draft" && (
                <Button variant="secondary" icon={<CheckCircle2 className="h-4 w-4" />} onClick={() => setConfirm("confirm")}>
                  Confirm
                </Button>
              )}
              {["draft", "confirmed"].includes(order.status) && (
                <Button variant="success" icon={<PackageCheck className="h-4 w-4" />} onClick={() => setConfirm("fulfil")}>
                  Fulfil order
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
                { key: "draft", label: online ? "Placed" : "Draft", description: date(order.created_at) },
                {
                  key: "confirmed",
                  label: "Confirmed",
                  description: order.confirmed_at ? `${date(order.confirmed_at)}${online && !fulfilled ? " · stock held" : ""}` : "Availability checked",
                },
                { key: "fulfilled", label: "Fulfilled", description: order.fulfilled_at ? date(order.fulfilled_at) : "Stock deducted on fulfil" },
              ]}
            />
            {order.status === "cancelled" && (
              <p className="mt-4 rounded-xl bg-red-500/5 px-4 py-2.5 text-sm font-medium text-red-600 dark:text-red-400">This order was cancelled. No stock was deducted.</p>
            )}
            <ErrorBanner message={action.error?.message} />
          </CardBody>
        </Card>

        {fulfilled && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <ProfitTile label={returns.length ? "Revenue (ex tax, after returns)" : "Revenue (ex tax)"} value={money(revenueExTax)} />
            <ProfitTile label="Cost of goods sold" value={money(costTotal)} />
            <ProfitTile
              label="Gross profit"
              value={money(profit)}
              accent={profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}
              footer={
                <div className="mt-2">
                  <div className="mb-1 flex justify-between text-xs text-muted">
                    <span>Margin</span>
                    <span className="font-semibold text-ink">{percent(margin)}</span>
                  </div>
                  <ProgressBar value={Math.max(0, margin ?? 0)} max={100} tone={profit >= 0 ? "green" : "red"} />
                </div>
              }
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <Card className="overflow-hidden">
              <CardHeader title="Items" description={`${items.length} line${items.length === 1 ? "" : "s"} · ${qty(units)} units`} icon={<ShoppingBag className="h-[18px] w-[18px]" />} />
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] table-stack text-sm">
                  <thead>
                    <tr className="border-y border-line bg-surface-2/70 text-[11px] font-semibold tracking-wider text-muted uppercase">
                      <th className="px-5 py-2.5 text-left">Product</th>
                      <th className="px-3 py-2.5 text-right">Qty</th>
                      <th className="px-3 py-2.5 text-right">Price</th>
                      <th className="px-3 py-2.5 text-right">Discount</th>
                      <th className="px-3 py-2.5 text-right">Tax</th>
                      {fulfilled && <th className="px-3 py-2.5 text-right">Unit cost</th>}
                      <th className="px-5 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => {
                      const lineMargin = item.line_total > 0 ? ((item.line_total - item.unit_cost * item.quantity) / item.line_total) * 100 : null;
                      return (
                        <tr key={item.id} className="border-b border-line last:border-0">
                          <td className="px-5 py-3">
                            <p className="font-medium text-ink">{item.product?.name}</p>
                            <p className="font-mono text-[11px] text-muted">{item.product?.sku}</p>
                          </td>
                          <td className="tabular px-3 py-3 text-right">
                            {qty(item.quantity, item.product?.unit?.short_name)}
                            {item.returned_quantity > 0 && <span className="block text-[11px] text-amber-600 dark:text-amber-400">{qty(item.returned_quantity)} returned</span>}
                          </td>
                          <td className="tabular px-3 py-3 text-right text-ink-2">{money(item.unit_price)}</td>
                          <td className="tabular px-3 py-3 text-right text-ink-2">{item.discount > 0 ? `−${money(item.discount)}` : "—"}</td>
                          <td className="tabular px-3 py-3 text-right text-ink-2">{item.tax_rate}%</td>
                          {fulfilled && (
                            <td className="tabular px-3 py-3 text-right text-ink-2">
                              {money(item.unit_cost)}
                              {lineMargin !== null && (
                                <span className={cn("block text-[11px]", lineMargin >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-500")}>
                                  {percent(lineMargin)} margin
                                </span>
                              )}
                            </td>
                          )}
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
                      { label: "Discounts", value: order.discount_total > 0 ? `−${money(order.discount_total)}` : money(0), muted: order.discount_total === 0 },
                      { label: "Tax", value: money(order.tax_total) },
                      ...(online || order.delivery_charge > 0 ? [{ label: "Delivery", value: money(order.delivery_charge), muted: order.delivery_charge === 0 }] : []),
                      { label: "Total", value: money(order.total), strong: true },
                      ...(order.returned_total > 0 ? [{ label: "Returned", value: `−${money(order.returned_total)}` }] : []),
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
            {online && (
              <InfoCard title="Deliver to" icon={<Truck className="h-[18px] w-[18px]" />}>
                <p className="pb-1 text-base font-semibold text-ink">{order.shipping_name}</p>
                <InfoLine label="Phone">
                  {order.shipping_phone && (
                    <a href={`tel:${order.shipping_phone}`} className="text-brand hover:underline">
                      {order.shipping_phone}
                    </a>
                  )}
                </InfoLine>
                <InfoLine label="Address">{[order.shipping_address, order.shipping_area].filter(Boolean).join(", ")}</InfoLine>
                <InfoLine label="Zone">{order.delivery_zone === "inside_dhaka" ? "Inside Dhaka" : order.delivery_zone === "outside_dhaka" ? "Outside Dhaka" : null}</InfoLine>
                <InfoLine label="Email">{order.shipping_email}</InfoLine>
                <InfoLine label="Payment">
                  {order.payment_method === "cash_on_delivery" ? "Cash on delivery" : order.payment_method}
                  {order.payment_method === "cash_on_delivery" && order.status !== "cancelled" && due > 0 && (
                    <span className="block text-xs font-normal text-amber-600 dark:text-amber-400">Collect {money(due)}</span>
                  )}
                </InfoLine>
              </InfoCard>
            )}

            <InfoCard title="Customer" icon={<UserRound className="h-[18px] w-[18px]" />}>
              {order.customer ? (
                <>
                  <p className="pb-1 text-base font-semibold text-ink">{order.customer.name}</p>
                  <InfoLine label="Email">{order.customer.email}</InfoLine>
                  <InfoLine label="Phone">{order.customer.phone}</InfoLine>
                  <InfoLine label="Address">{[order.customer.address, order.customer.city].filter(Boolean).join(", ")}</InfoLine>
                  <InfoLine label="Payment terms">{order.customer.payment_terms !== undefined ? `${order.customer.payment_terms} days` : null}</InfoLine>
                </>
              ) : (
                <p className="text-sm text-muted italic">Walk-in customer</p>
              )}
              <InfoLine label="Their reference">{order.customer_reference}</InfoLine>
            </InfoCard>

            {(order.channel === "pos" || (order.payments?.length ?? 0) > 0) && (
              <InfoCard title="Payments" icon={<CircleDollarSign className="h-[18px] w-[18px]" />}>
                {(order.payments ?? []).map((payment) => (
                  <InfoLine key={payment.id} label={payment.kind === "refund" ? `Given back · ${paymentMethodLabel(payment.method)}` : paymentMethodLabel(payment.method)}>
                    {payment.amount < 0 ? `−${money(-payment.amount)}` : money(payment.amount)}
                    {payment.reference && <span className="block text-xs font-normal text-muted">{payment.reference}</span>}
                  </InfoLine>
                ))}
                {order.returned_total > 0 && <InfoLine label="Value returned">{money(order.returned_total)}</InfoLine>}
                <InfoLine label={returns.some((entry) => entry.refunded > 0) ? "Paid after refunds" : "Paid"}>{money(order.paid_total)}</InfoLine>
                <InfoLine label="Balance due">
                  <span className={due > 0 ? "text-amber-600 dark:text-amber-400" : undefined}>{money(due)}</span>
                </InfoLine>
              </InfoCard>
            )}

            <InfoCard title="Fulfilment" icon={<Building2 className="h-[18px] w-[18px]" />}>
              <p className="pb-1 text-base font-semibold text-ink">
                {order.branch?.name} <span className="font-mono text-xs text-muted">{order.branch?.code}</span>
              </p>
              <InfoLine label="Address">{[order.branch?.address, order.branch?.city].filter(Boolean).join(", ")}</InfoLine>
              <InfoLine label="Order date">{date(order.order_date)}</InfoLine>
              <InfoLine label="Created by">{order.creator?.name}</InfoLine>
            </InfoCard>

            <Card>
              <CardHeader title="Activity" />
              <CardBody>
                <Timeline events={timeline(order)} />
              </CardBody>
            </Card>
          </div>
        </div>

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
          title="Cancel sales order?"
          message={`${order.number} will be cancelled. No stock has been deducted yet.`}
          confirmLabel="Cancel order"
        />
        <ConfirmDialog
          open={confirm === "confirm"}
          tone="primary"
          onClose={() => setConfirm(null)}
          onConfirm={() => action.mutate("confirm")}
          loading={action.isPending}
          title="Confirm this order?"
          message={`Stock availability at ${order.branch?.name ?? "the branch"} will be checked and the order locked for editing.`}
          confirmLabel="Confirm order"
        />
        <ConfirmDialog
          open={confirm === "fulfil"}
          tone="primary"
          onClose={() => setConfirm(null)}
          onConfirm={() => action.mutate("fulfil")}
          loading={action.isPending}
          title="Fulfil and ship?"
          message={
            <>
              {qty(units)} units will be deducted from <strong>{order.branch?.name}</strong> at current average cost. Goods that come back later are recorded with Return items.
            </>
          }
          confirmLabel="Fulfil order"
        />
      </div>
      {confirm === "return" && <ReturnDialog order={order} onClose={() => setConfirm(null)} />}
      {printing === "receipt" && (
        <RollPrintArea active={printActive}>
          <PosReceipt order={order} />
        </RollPrintArea>
      )}
    </>
  );
}

function ProfitTile({ label, value, accent, footer }: { label: string; value: string; accent?: string; footer?: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        <TrendingUp className="h-4 w-4 text-muted" />
      </div>
      <p className={cn("tabular mt-2 text-2xl font-bold tracking-tight", accent ?? "text-ink")}>{value}</p>
      {footer}
    </div>
  );
}

function timeline(order: SalesOrder): TimelineEvent[] {
  const events: TimelineEvent[] = [
    order.channel === "online"
      ? { key: "created", title: "Placed on the web shop", time: dateTime(order.created_at), description: order.shipping_name ?? undefined, tone: "brand" }
      : { key: "created", title: "Draft created", time: dateTime(order.created_at), description: order.creator ? `by ${order.creator.name}` : undefined, tone: "slate" },
  ];
  if (order.confirmed_at) events.push({ key: "confirmed", title: "Confirmed", time: dateTime(order.confirmed_at), tone: "brand" });
  if (order.fulfilled_at) {
    events.push({
      key: "fulfilled",
      title: "Fulfilled & shipped",
      time: dateTime(order.fulfilled_at),
      tone: "green",
      description: `Cost of goods ${money(order.cost_total)}`,
    });
  }
  for (const entry of order.returns ?? []) {
    const goods = entry.items.map((item) => `${qty(item.quantity)} × ${item.product?.name ?? "item"}${item.restocked ? "" : " (damaged, not restocked)"}`).join(", ");
    events.push({
      key: entry.number,
      title: `Returned · ${entry.number}`,
      time: dateTime(entry.returned_at),
      tone: "red",
      description: [goods, entry.reason, `${money(entry.refunded)} given back`, entry.creator && `by ${entry.creator.name}`].filter(Boolean).join(" · "),
    });
  }
  if (order.status === "cancelled") events.push({ key: "cancelled", title: "Cancelled", time: "Closed without fulfilment", tone: "red" });
  return events;
}
