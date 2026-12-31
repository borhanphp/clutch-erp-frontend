"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import { http } from "@/lib/api";
import { money, qty } from "@/lib/format";
import { useApiMutation } from "@/lib/hooks";
import type { PaymentMethod, SalesOrder, SalesOrderItem } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { ErrorBanner, TotalsList, n } from "@/components/documents/parts";
import { MethodFields } from "@/components/service/job-dialogs";
import { ACCOUNTS_KEY } from "@/components/accounts/shared";

const round2 = (value: number) => Math.round(value * 100) / 100;
const round3 = (value: number) => Math.round(value * 1000) / 1000;
const leftOf = (item: SalesOrderItem) => round3(item.quantity - item.returned_quantity);

/** What the chosen quantities are worth, worked out the way the server does. */
function valueOf(order: SalesOrder, quantities: Record<number, number>) {
  const items = order.items ?? [];
  const returned = order.returns ?? [];
  const taken = (item: SalesOrderItem) =>
    returned.flatMap((entry) => entry.items).reduce((sum, line) => sum + (line.sales_order_item_id === item.id ? line.line_total : 0), 0);

  let subtotal = 0;
  let tax = 0;
  for (const item of items) {
    const quantity = quantities[item.id] ?? 0;
    if (quantity <= 0) continue;
    const valueLeft = round2(item.line_total - taken(item));
    const value = quantity >= leftOf(item) ? valueLeft : Math.min(valueLeft, round2((item.line_total * quantity) / item.quantity));
    subtotal += value;
    tax += (value * item.tax_rate) / 100;
  }
  if (items.every((item) => (quantities[item.id] ?? 0) >= leftOf(item))) tax = order.tax_total - returned.reduce((sum, entry) => sum + entry.tax_total, 0);

  return round2(round2(subtotal) + round2(tax));
}

/** Take goods back on a completed sale. Mount only while open. */
export function ReturnDialog({ order, onClose }: { order: SalesOrder; onClose: () => void }) {
  const items = (order.items ?? []).filter((item) => leftOf(item) > 0);
  const [quantities, setQuantities] = useState<Record<number, string>>(() => (items.length === 1 ? { [items[0].id]: String(leftOf(items[0])) } : {}));
  const [damaged, setDamaged] = useState<number[]>([]);
  const [method, setMethod] = useState<PaymentMethod>(order.payments?.find((payment) => payment.amount > 0)?.method ?? "cash");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");

  const chosen = items.filter((item) => n(quantities[item.id] ?? "") > 0);
  const tooMany = items.some((item) => n(quantities[item.id] ?? "") > leftOf(item));
  const value = valueOf(order, Object.fromEntries(items.map((item) => [item.id, n(quantities[item.id] ?? "")])));
  const owed = Math.max(0, round2(order.total - order.returned_total - order.paid_total));
  const offDue = Math.min(owed, value);
  const refund = round2(value - offDue);

  const save = useApiMutation(
    () =>
      http.post<SalesOrder>(`sales-orders/${order.id}/return`, {
        items: chosen.map((item) => ({ item_id: item.id, quantity: n(quantities[item.id]), restock: !damaged.includes(item.id) })),
        method,
        reference: method === "cash" ? null : reference.trim() || null,
        reason: reason.trim() || null,
      }),
    {
      invalidate: [["sales-orders"], ["stock"], ["products"], ["movements"], ["dashboard"], ["reports"], ["reorder"], ACCOUNTS_KEY],
      success: refund > 0 ? `Return saved. Give the customer ${money(refund)}` : "Return saved",
      onSuccess: onClose,
    },
  );

  const setQuantity = (id: number, quantity: string) => setQuantities((current) => ({ ...current, [id]: quantity }));

  return (
    <Modal
      open
      onClose={onClose}
      title="Return items"
      description={[order.number, order.customer?.name ?? order.shipping_name ?? "Walk-in customer"].join(" · ")}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Close
          </Button>
          <Button loading={save.isPending} disabled={chosen.length === 0 || tooMany} icon={<Undo2 className="h-4 w-4" />} onClick={() => save.mutate(undefined)}>
            {refund > 0 ? `Return & give back ${money(refund)}` : "Save return"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted">How many of each is the customer bringing back?</p>
          {items.length > 1 && (
            <Button variant="ghost" size="sm" onClick={() => setQuantities(Object.fromEntries(items.map((item) => [item.id, String(leftOf(item))])))}>
              Return everything
            </Button>
          )}
        </div>
        <ul className="divide-y divide-line rounded-xl border border-line">
          {items.map((item) => {
            const quantity = quantities[item.id] ?? "";
            const over = n(quantity) > leftOf(item);
            return (
              <li key={item.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{item.product?.name}</p>
                    <p className={over ? "text-xs font-medium text-red-500" : "text-xs text-muted"}>
                      {over ? "Only " : ""}
                      {qty(leftOf(item), item.product?.unit?.short_name)} {over ? "left to return" : "can be returned"}
                    </p>
                  </div>
                  <div className="w-24 shrink-0">
                    <Input
                      type="number"
                      min={0}
                      max={leftOf(item)}
                      step="any"
                      value={quantity}
                      placeholder="0"
                      invalid={over}
                      onChange={(e) => setQuantity(item.id, e.target.value)}
                      className="text-right"
                      aria-label={`Quantity of ${item.product?.name} to return`}
                    />
                  </div>
                </div>
                {n(quantity) > 0 && (
                  <label className="mt-2 flex w-fit cursor-pointer items-center gap-2 text-sm text-ink-2">
                    <Checkbox
                      checked={!damaged.includes(item.id)}
                      onChange={(e) => setDamaged((current) => (e.target.checked ? current.filter((id) => id !== item.id) : [...current, item.id]))}
                    />
                    Put back in stock <span className="text-xs text-muted">(untick if damaged)</span>
                  </label>
                )}
              </li>
            );
          })}
        </ul>

        <Field label="Reason">{(id) => <Input id={id} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} placeholder="Optional, e.g. wrong model" />}</Field>

        {chosen.length > 0 && !tooMany && (
          <>
            <TotalsList
              rows={[
                { label: "Value returned", value: money(value) },
                ...(offDue > 0 ? [{ label: "Taken off what the customer owes", value: `−${money(offDue)}` }] : []),
                { label: "Give back to customer", value: money(refund), strong: true },
              ]}
            />
            {refund > 0 && <MethodFields label="Given back by" method={method} onMethod={setMethod} reference={reference} onReference={setReference} />}
          </>
        )}
        <ErrorBanner message={save.error?.message} />
      </div>
    </Modal>
  );
}
