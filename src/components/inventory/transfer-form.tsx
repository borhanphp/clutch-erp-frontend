"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowRight, PackageOpen, Trash2 } from "lucide-react";
import { http } from "@/lib/api";
import { qty, today } from "@/lib/format";
import { useApiMutation, useScopedQuery } from "@/lib/hooks";
import type { Branch, StockTransfer } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { ProductPicker, type LookupProduct } from "@/components/inventory/product-picker";

interface Line {
  product_id: number;
  name: string;
  sku: string;
  unit: string | null;
  quantity: string;
}

/** Availability of a set of products at a branch, keyed by product id. */
export function useAvailability(branchId: number | null, lines: { product_id: number; sku: string }[]) {
  const ids = lines.map((l) => l.product_id).sort((a, b) => a - b);
  return useScopedQuery(
    ["products", "availability", branchId, ids.join(",")],
    async () => {
      const results = await Promise.all(
        lines.map((line) => http.get<LookupProduct[]>("products/lookup", { search: line.sku, branch_id: branchId ?? undefined })),
      );
      const map = new Map<number, number>();
      results.forEach((list, index) => {
        const match = list.find((p) => p.id === lines[index].product_id);
        map.set(lines[index].product_id, match?.on_hand ?? 0);
      });
      return map;
    },
    { enabled: branchId !== null && lines.length > 0, staleTime: 10_000 },
  );
}

export function TransferForm({ transfer }: { transfer?: StockTransfer }) {
  const router = useRouter();
  const { company, branch } = useSession();
  const branches = company.branches;
  // Destinations may include branches the user can't open themselves (e.g. a store
  // pushing returns back to the warehouse), so they come from the company directory.
  const { data: directory } = useScopedQuery(["branch-directory"], () =>
    http.get<{ data: Pick<Branch, "id" | "name" | "code" | "type" | "city">[] }>("branch-directory").then((r) => r.data),
  );
  const destinations = directory ?? branches;

  const [fromId, setFromId] = useState<number | null>(transfer?.from_branch_id ?? branch?.id ?? branches[0]?.id ?? null);
  const [toId, setToId] = useState<number | null>(transfer?.to_branch_id ?? branches.find((b) => b.id !== (branch?.id ?? branches[0]?.id))?.id ?? null);
  const [date, setDate] = useState(transfer?.transfer_date ?? today());
  const [notes, setNotes] = useState(transfer?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(
    () =>
      transfer?.items?.map((item) => ({
        product_id: item.product_id,
        name: item.product?.name ?? `#${item.product_id}`,
        sku: item.product?.sku ?? "",
        unit: item.product?.unit?.short_name ?? null,
        quantity: String(item.quantity),
      })) ?? [],
  );

  const availability = useAvailability(fromId, lines);

  const save = useApiMutation(
    (payload: Record<string, unknown>) =>
      transfer ? http.put<StockTransfer>(`transfers/${transfer.id}`, payload) : http.post<StockTransfer>("transfers", payload),
    {
      invalidate: [["transfers"], ["stock"]],
      success: transfer ? "Transfer updated" : "Transfer created as draft",
      onSuccess: (result) => router.push(`/inventory/transfers/${result.id}`),
    },
  );
  const errors = save.error?.errors ?? {};

  const totalUnits = useMemo(() => lines.reduce((sum, l) => sum + (Number(l.quantity) || 0), 0), [lines]);

  const addProduct = (product: LookupProduct) => {
    setLines((current) =>
      current.some((l) => l.product_id === product.id)
        ? current
        : [...current, { product_id: product.id, name: product.name, sku: product.sku, unit: product.unit?.short_name ?? null, quantity: "1" }],
    );
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({
      from_branch_id: fromId,
      to_branch_id: toId,
      transfer_date: date,
      notes: notes || null,
      items: lines.map((l) => ({ product_id: l.product_id, quantity: Number(l.quantity) })),
    });
  };

  const fromBranch = branches.find((b) => b.id === fromId);
  const toBranch = destinations.find((b) => b.id === toId);

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <Card>
          <CardHeader title="Route" description="Stock leaves the source when dispatched and arrives when received." />
          <CardBody>
            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-[1fr_auto_1fr]">
              <Field label="From branch" required error={errors.from_branch_id?.[0]}>
                {(id) => (
                  <Select id={id} value={fromId ?? ""} onChange={(e) => setFromId(Number(e.target.value))} invalid={!!errors.from_branch_id}>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <div className="hidden h-9.5 items-center justify-center sm:flex">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-on-brand">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </div>
              <Field label="To branch" required error={errors.to_branch_id?.[0]}>
                {(id) => (
                  <Select id={id} value={toId ?? ""} onChange={(e) => setToId(Number(e.target.value))} invalid={!!errors.to_branch_id}>
                    <option value="" disabled>
                      Select destination
                    </option>
                    {destinations
                      .filter((b) => b.id !== fromId)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                  </Select>
                )}
              </Field>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Items"
            description={fromBranch ? `Availability shown for ${fromBranch.name}` : undefined}
            action={<span className="text-xs font-semibold text-muted">{lines.length} lines · {qty(totalUnits)} units</span>}
          />
          <CardBody className="space-y-4">
            <ProductPicker branchId={fromId} onSelect={addProduct} excludeIds={lines.map((l) => l.product_id)} priceField="cost_price" />
            {errors.items && <p className="text-xs font-medium text-red-500">{errors.items[0]}</p>}

            {lines.length === 0 ? (
              <EmptyState icon={<PackageOpen className="h-6 w-6" />} title="No items yet" description="Search above to add products to this transfer." />
            ) : (
              <div className="overflow-hidden rounded-xl border border-line">
                <table className="w-full table-stack text-sm">
                  <thead>
                    <tr className="bg-surface-2 text-[11px] font-semibold tracking-wider text-muted uppercase">
                      <th className="px-4 py-2.5 text-left">Product</th>
                      <th className="px-4 py-2.5 text-right">Available</th>
                      <th className="w-40 px-4 py-2.5 text-right">Quantity</th>
                      <th className="w-12" />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => {
                      const available = availability.data?.get(line.product_id);
                      const over = available !== undefined && Number(line.quantity) > available;
                      const lineError = errors[`items.${index}.quantity`]?.[0] ?? errors[`items.${index}.product_id`]?.[0];
                      return (
                        <tr key={line.product_id} className="border-t border-line">
                          <td className="px-4 py-2.5">
                            <p className="font-medium">{line.name}</p>
                            <p className="font-mono text-[11px] text-muted">{line.sku}</p>
                            {lineError && <p className="text-xs text-red-500">{lineError}</p>}
                          </td>
                          <td className={cn("tabular px-4 py-2.5 text-right", over ? "font-semibold text-red-600 dark:text-red-400" : "text-muted")}>
                            {available === undefined ? "…" : qty(available, line.unit)}
                          </td>
                          <td className="px-4 py-2.5">
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={line.quantity}
                              invalid={over || !!lineError}
                              onChange={(e) =>
                                setLines((current) => current.map((l) => (l.product_id === line.product_id ? { ...l, quantity: e.target.value } : l)))
                              }
                              className="text-right"
                            />
                          </td>
                          <td data-cell="actions" className="pr-3 text-right">
                            <button
                              type="button"
                              onClick={() => setLines((current) => current.filter((l) => l.product_id !== line.product_id))}
                              className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-500"
                              aria-label={`Remove ${line.name}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {lines.some((l) => {
              const available = availability.data?.get(l.product_id);
              return available !== undefined && Number(l.quantity) > available;
            }) && (
              <p className="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4" /> Some quantities exceed what is available at the source. Dispatch will be rejected unless stock arrives first.
              </p>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Details" />
          <CardBody className="space-y-4">
            <Field label="Transfer date" required error={errors.transfer_date?.[0]}>
              {(id) => <Input id={id} type="date" value={date} onChange={(e) => setDate(e.target.value)} invalid={!!errors.transfer_date} />}
            </Field>
            <Field label="Notes" error={errors.notes?.[0]}>
              {(id) => <Textarea id={id} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Reason, carrier, reference…" rows={4} />}
            </Field>
          </CardBody>
        </Card>

        <Card className="overflow-hidden">
          <div className="bg-sidebar px-5 py-4 text-white">
            <p className="text-xs font-medium text-white/70">Summary</p>
            <p className="mt-1 text-sm font-semibold">
              {fromBranch?.name ?? "—"} <ArrowRight className="inline h-3.5 w-3.5" /> {toBranch?.name ?? "—"}
            </p>
          </div>
          <CardBody className="space-y-3 pt-4">
            <div className="flex justify-between text-sm">
              <span className="text-muted">Lines</span>
              <span className="font-semibold">{lines.length}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted">Total units</span>
              <span className="tabular font-semibold">{qty(totalUnits)}</span>
            </div>
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="secondary" className="flex-1" onClick={() => router.back()}>
                Cancel
              </Button>
              <Button type="submit" className="flex-1" loading={save.isPending} disabled={lines.length === 0 || !toId}>
                {transfer ? "Save changes" : "Create draft"}
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>
    </form>
  );
}
