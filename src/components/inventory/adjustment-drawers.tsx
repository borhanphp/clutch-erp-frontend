"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Minus, PackageOpen, Plus, Trash2 } from "lucide-react";
import { http } from "@/lib/api";
import { date, dateTime, money, qty, today } from "@/lib/format";
import { useApiMutation, useScopedQuery } from "@/lib/hooks";
import type { StockAdjustment } from "@/lib/types";
import { ADJUSTMENT_REASONS, cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DetailRow } from "@/components/ui/card";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { Drawer } from "@/components/ui/overlay";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { ProductPicker, type LookupProduct } from "./product-picker";
import { ProductCell, SignedQty } from "./bits";
import { useAvailability } from "./transfer-form";

export function reasonLabel(reason: string): string {
  return ADJUSTMENT_REASONS.find((r) => r.value === reason)?.label ?? reason;
}

interface Line {
  product_id: number;
  name: string;
  sku: string;
  unit: string | null;
  direction: 1 | -1;
  quantity: string;
  unit_cost: string;
}

/** Drawer to create and immediately post a stock adjustment. Mount only while open. */
export function NewAdjustmentDrawer({ onClose, onCreated }: { onClose: () => void; onCreated?: (adjustment: StockAdjustment) => void }) {
  const { company, branch } = useSession();
  const [branchId, setBranchId] = useState<number | null>(branch?.id ?? company.branches[0]?.id ?? null);
  const [reason, setReason] = useState("count");
  const [adjustmentDate, setAdjustmentDate] = useState(today());
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const availability = useAvailability(branchId, lines);

  const save = useApiMutation((payload: Record<string, unknown>) => http.post<StockAdjustment>("adjustments", payload), {
    invalidate: [["adjustments"], ["stock"], ["movements"], ["dashboard"], ["products"], ["reports"]],
    success: (result) => `${result.number} posted`,
    onSuccess: (result) => {
      onCreated?.(result);
      onClose();
    },
  });
  const errors = save.error?.errors ?? {};

  const addProduct = (product: LookupProduct) =>
    setLines((current) =>
      current.some((l) => l.product_id === product.id)
        ? current
        : [
            ...current,
            {
              product_id: product.id,
              name: product.name,
              sku: product.sku,
              unit: product.unit?.short_name ?? null,
              direction: reason === "found" ? 1 : -1,
              quantity: "1",
              unit_cost: "",
            },
          ],
    );

  const update = (productId: number, patch: Partial<Line>) =>
    setLines((current) => current.map((l) => (l.product_id === productId ? { ...l, ...patch } : l)));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({
      branch_id: branchId,
      reason,
      adjustment_date: adjustmentDate,
      notes: notes || null,
      items: lines.map((l) => ({
        product_id: l.product_id,
        quantity: l.direction * Number(l.quantity),
        unit_cost: l.direction > 0 && l.unit_cost !== "" ? Number(l.unit_cost) : null,
      })),
    });
  };

  return (
    <Drawer
      open
      onClose={onClose}
      width="xl"
      title="New stock adjustment"
      description="Adjustments post immediately to the stock ledger."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="adjustment-form" loading={save.isPending} disabled={lines.length === 0}>
            Post adjustment
          </Button>
        </>
      }
    >
      <form id="adjustment-form" onSubmit={submit} className="space-y-5">
        <FormGrid>
          <Field label="Branch" required error={errors.branch_id?.[0]}>
            {(id) => (
              <Select id={id} value={branchId ?? ""} onChange={(e) => setBranchId(Number(e.target.value))}>
                {company.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Reason" required error={errors.reason?.[0]}>
            {(id) => (
              <Select id={id} value={reason} onChange={(e) => setReason(e.target.value)}>
                {ADJUSTMENT_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Date" required error={errors.adjustment_date?.[0]}>
            {(id) => <Input id={id} type="date" value={adjustmentDate} onChange={(e) => setAdjustmentDate(e.target.value)} />}
          </Field>
          <Field label="Notes" error={errors.notes?.[0]}>
            {(id) => <Textarea id={id} rows={1} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What happened?" />}
          </Field>
        </FormGrid>

        <div>
          <p className="mb-2 text-[13px] font-medium text-ink-2">Products</p>
          <ProductPicker branchId={branchId} onSelect={addProduct} excludeIds={lines.map((l) => l.product_id)} priceField="cost_price" />
          {errors.items && <p className="mt-2 text-xs font-medium text-red-500">{errors.items[0]}</p>}
        </div>

        {lines.length === 0 ? (
          <EmptyState icon={<PackageOpen className="h-6 w-6" />} title="No products added" description="Search above, then choose whether each line adds or removes stock." />
        ) : (
          <ul className="space-y-3">
            {lines.map((line, index) => {
              const onHand = availability.data?.get(line.product_id);
              const change = line.direction * (Number(line.quantity) || 0);
              const after = onHand !== undefined ? onHand + change : undefined;
              const lineError = errors[`items.${index}.quantity`]?.[0] ?? errors[`items.${index}.unit_cost`]?.[0];
              return (
                <li key={line.product_id} className="rounded-xl border border-line bg-surface-2/50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <ProductCell name={line.name} sku={line.sku} />
                    <button
                      type="button"
                      onClick={() => setLines((current) => current.filter((l) => l.product_id !== line.product_id))}
                      className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-500"
                      aria-label={`Remove ${line.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-end gap-3">
                    <div className="flex rounded-lg border border-line bg-surface p-0.5" role="group" aria-label="Direction">
                      <button
                        type="button"
                        onClick={() => update(line.product_id, { direction: 1 })}
                        className={cn(
                          "flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition",
                          line.direction > 0 ? "bg-emerald-500 text-white" : "text-muted hover:text-ink",
                        )}
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                      <button
                        type="button"
                        onClick={() => update(line.product_id, { direction: -1, unit_cost: "" })}
                        className={cn(
                          "flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition",
                          line.direction < 0 ? "bg-red-500 text-white" : "text-muted hover:text-ink",
                        )}
                      >
                        <Minus className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                    <div className="w-28">
                      <label className="mb-1 block text-[11px] font-medium text-muted">Quantity</label>
                      <Input
                        type="number"
                        min="0"
                        step="any"
                        value={line.quantity}
                        invalid={!!lineError || (after !== undefined && after < 0)}
                        onChange={(e) => update(line.product_id, { quantity: e.target.value })}
                        className="text-right"
                      />
                    </div>
                    {line.direction > 0 && (
                      <div className="w-32">
                        <label className="mb-1 block text-[11px] font-medium text-muted">Unit cost (optional)</label>
                        <Input
                          type="number"
                          min="0"
                          step="any"
                          value={line.unit_cost}
                          placeholder="Avg cost"
                          onChange={(e) => update(line.product_id, { unit_cost: e.target.value })}
                          className="text-right"
                        />
                      </div>
                    )}
                    <div className="ml-auto text-right">
                      <p className="text-[11px] font-medium text-muted">On hand</p>
                      <p className="tabular flex items-center gap-1.5 text-sm font-semibold">
                        <span className="text-muted">{onHand === undefined ? "…" : qty(onHand)}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-muted" />
                        <span className={cn(after !== undefined && after < 0 ? "text-red-600" : change >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
                          {after === undefined ? "…" : qty(after, line.unit)}
                        </span>
                      </p>
                    </div>
                  </div>
                  {lineError && <p className="mt-2 text-xs text-red-500">{lineError}</p>}
                </li>
              );
            })}
          </ul>
        )}
      </form>
    </Drawer>
  );
}

/** Read-only view of a posted adjustment. Mount only while open. */
export function AdjustmentDetailDrawer({ adjustmentId, onClose }: { adjustmentId: number; onClose: () => void }) {
  const { data, isLoading } = useScopedQuery(["adjustments", "detail", adjustmentId], () => http.get<StockAdjustment>(`adjustments/${adjustmentId}`));

  return (
    <Drawer open onClose={onClose} width="lg" title={data?.number ?? "Adjustment"} description={data ? `${reasonLabel(data.reason)} · ${data.branch?.name}` : undefined}>
      {isLoading || !data ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-line p-4">
              <p className="text-xs text-muted">Value change</p>
              <p className={cn("tabular mt-1 text-xl font-bold", data.value_change < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400")}>
                {money(data.value_change)}
              </p>
            </div>
            <div className="rounded-xl border border-line p-4">
              <p className="text-xs text-muted">Reason</p>
              <p className="mt-1.5">
                <Badge tone={data.value_change < 0 ? "red" : "green"}>{reasonLabel(data.reason)}</Badge>
              </p>
            </div>
          </div>
          <dl className="divide-y divide-line">
            <DetailRow label="Branch">{data.branch?.name}</DetailRow>
            <DetailRow label="Date">{date(data.adjustment_date)}</DetailRow>
            <DetailRow label="Posted">{dateTime(data.created_at)}</DetailRow>
            <DetailRow label="Posted by">{data.creator?.name ?? "—"}</DetailRow>
          </dl>
          {data.notes && <p className="rounded-xl bg-surface-2 p-3.5 text-sm whitespace-pre-line">{data.notes}</p>}
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full table-stack text-sm">
              <thead>
                <tr className="bg-surface-2 text-[11px] font-semibold tracking-wider text-muted uppercase">
                  <th className="px-4 py-2.5 text-left">Product</th>
                  <th className="px-4 py-2.5 text-right">Qty</th>
                  <th className="px-4 py-2.5 text-right">Unit cost</th>
                  <th className="px-4 py-2.5 text-right">Value</th>
                </tr>
              </thead>
              <tbody>
                {data.items?.map((item) => (
                  <tr key={item.id} className="border-t border-line">
                    <td className="px-4 py-2.5">
                      <ProductCell name={item.product?.name} sku={item.product?.sku} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <SignedQty value={item.quantity} unit={item.product?.unit?.short_name} />
                    </td>
                    <td className="tabular px-4 py-2.5 text-right text-ink-2">{money(item.unit_cost)}</td>
                    <td className="tabular px-4 py-2.5 text-right font-semibold">{money(item.quantity * item.unit_cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Drawer>
  );
}
