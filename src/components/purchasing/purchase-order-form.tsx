"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, PackagePlus, Save, Trash2, Truck } from "lucide-react";
import { http } from "@/lib/api";
import { money, qty, today } from "@/lib/format";
import { useApiMutation, useScopedQuery } from "@/lib/hooks";
import type { PurchaseOrder } from "@/lib/types";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { ProductPicker, type LookupProduct } from "@/components/inventory/product-picker";
import { CellInput, ErrorBanner, TotalsList, n } from "@/components/documents/parts";

interface SupplierOption {
  id: number;
  name: string;
  code: string | null;
  payment_terms: number;
}

interface Line {
  key: string;
  product_id: number;
  name: string;
  sku: string;
  unit: string | null;
  on_hand: number | null;
  quantity: string;
  unit_cost: string;
  tax_rate: string;
}

function linesFrom(order: PurchaseOrder | undefined): Line[] {
  return (order?.items ?? []).map((item) => ({
    key: `item-${item.id}`,
    product_id: item.product_id,
    name: item.product?.name ?? `Product #${item.product_id}`,
    sku: item.product?.sku ?? "",
    unit: item.product?.unit?.short_name ?? null,
    on_hand: null,
    quantity: String(item.quantity),
    unit_cost: String(item.unit_cost),
    tax_rate: String(item.tax_rate),
  }));
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function PurchaseOrderForm({ order }: { order?: PurchaseOrder }) {
  const router = useRouter();
  const { company, branch } = useSession();

  const [supplierId, setSupplierId] = useState<string>(order ? String(order.supplier_id) : "");
  const [branchId, setBranchId] = useState<string>(String(order?.branch_id ?? branch?.id ?? company.branches[0]?.id ?? ""));
  const [orderDate, setOrderDate] = useState(order?.order_date ?? today());
  const [expectedDate, setExpectedDate] = useState(order?.expected_date ?? addDays(today(), 7));
  const [reference, setReference] = useState(order?.supplier_reference ?? "");
  const [shipping, setShipping] = useState(order ? String(order.shipping) : "0");
  const [notes, setNotes] = useState(order?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(() => linesFrom(order));

  const suppliers = useScopedQuery(["suppliers", "all"], () => http.get<SupplierOption[]>("suppliers", { all: 1 }), { staleTime: 60_000 });

  const save = useApiMutation(
    (body: Record<string, unknown>) => (order ? http.put<PurchaseOrder>(`purchase-orders/${order.id}`, body) : http.post<PurchaseOrder>("purchase-orders", body)),
    {
      invalidate: [["purchase-orders"], ["dashboard"], ["suppliers"]],
      success: (result) => (order ? `${result.number} updated` : `${result.number} created as draft`),
      onSuccess: (result) => router.push(`/purchasing/orders/${result.id}`),
    },
  );

  const err = (field: string) => save.error?.field(field);

  const addProduct = (product: LookupProduct) => {
    setLines((current) => {
      const existing = current.find((line) => line.product_id === product.id);
      if (existing) {
        return current.map((line) => (line === existing ? { ...line, quantity: String(n(line.quantity) + 1) } : line));
      }
      return [
        ...current,
        {
          key: `new-${product.id}-${Date.now()}`,
          product_id: product.id,
          name: product.name,
          sku: product.sku,
          unit: product.unit?.short_name ?? null,
          on_hand: product.on_hand,
          quantity: "1",
          unit_cost: String(product.cost_price),
          tax_rate: String(product.tax_rate ?? 0),
        },
      ];
    });
  };

  const updateLine = (key: string, patch: Partial<Line>) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  const subtotal = lines.reduce((sum, line) => sum + n(line.quantity) * n(line.unit_cost), 0);
  const tax = lines.reduce((sum, line) => sum + n(line.quantity) * n(line.unit_cost) * (n(line.tax_rate) / 100), 0);
  const total = subtotal + tax + n(shipping);
  const units = lines.reduce((sum, line) => sum + n(line.quantity), 0);

  const selectedSupplier = suppliers.data?.find((s) => String(s.id) === supplierId);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    save.mutate({
      supplier_id: supplierId ? Number(supplierId) : null,
      branch_id: branchId ? Number(branchId) : null,
      order_date: orderDate,
      expected_date: expectedDate || null,
      supplier_reference: reference || null,
      shipping: n(shipping),
      notes: notes || null,
      items: lines.map((line) => ({
        product_id: line.product_id,
        quantity: n(line.quantity),
        unit_cost: n(line.unit_cost),
        tax_rate: n(line.tax_rate),
      })),
    });
  };

  const generalError = save.error && (save.error.field("items") ?? (Object.keys(save.error.errors).length === 0 ? save.error.message : null));

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <Card>
          <CardHeader title="Order details" description="Who you are buying from and where the goods are delivered." icon={<Truck className="h-[18px] w-[18px]" />} />
          <CardBody>
            <FormGrid>
              <Field label="Supplier" required error={err("supplier_id")}>
                {(id) => (
                  <Select
                    id={id}
                    value={supplierId}
                    onChange={(e) => {
                      setSupplierId(e.target.value);
                      const supplier = suppliers.data?.find((s) => String(s.id) === e.target.value);
                      if (supplier && !order) setExpectedDate(addDays(orderDate, Math.min(14, Math.max(3, Math.round(supplier.payment_terms / 4)))));
                    }}
                    invalid={!!err("supplier_id")}
                  >
                    <option value="">{suppliers.isLoading ? "Loading suppliers…" : "Select a supplier"}</option>
                    {suppliers.data?.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.code ? ` (${s.code})` : ""}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Deliver to branch" required error={err("branch_id")}>
                {(id) => (
                  <Select
                    id={id}
                    value={branchId}
                    onChange={(e) => {
                      setBranchId(e.target.value);
                      setLines((current) => current.map((line) => ({ ...line, on_hand: null })));
                    }}
                    invalid={!!err("branch_id")}
                  >
                    {company.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Order date" required error={err("order_date")}>
                {(id) => <Input id={id} type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} invalid={!!err("order_date")} />}
              </Field>
              <Field label="Expected delivery" error={err("expected_date")}>
                {(id) => <Input id={id} type="date" value={expectedDate ?? ""} onChange={(e) => setExpectedDate(e.target.value)} invalid={!!err("expected_date")} />}
              </Field>
              <Field label="Supplier reference" hint="Quote or invoice number from the supplier" error={err("supplier_reference")} className="sm:col-span-2">
                {(id) => <Input id={id} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. QUO-20481" />}
              </Field>
            </FormGrid>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Line items"
            description={lines.length ? `${lines.length} product${lines.length === 1 ? "" : "s"} · ${qty(units)} units` : "Add the products you are ordering."}
            icon={<PackagePlus className="h-[18px] w-[18px]" />}
          />
          <CardBody className="space-y-4">
            <ProductPicker
              onSelect={addProduct}
              branchId={branchId ? Number(branchId) : null}
              priceField="cost_price"
              placeholder="Add a product — search by name, SKU or barcode…"
            />
            {lines.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line">
                <EmptyState icon={<PackagePlus className="h-6 w-6" />} title="No lines yet" description="Search above to add products to this order." />
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[680px] table-stack text-sm">
                  <thead>
                    <tr className="border-b border-line bg-surface-2/70 text-[11px] font-semibold tracking-wider text-muted uppercase">
                      <th className="px-4 py-2.5 text-left">Product</th>
                      <th className="w-28 px-2 py-2.5 text-right">Qty</th>
                      <th className="w-32 px-2 py-2.5 text-right">Unit cost</th>
                      <th className="w-24 px-2 py-2.5 text-right">Tax</th>
                      <th className="w-32 px-4 py-2.5 text-right">Line total</th>
                      <th className="w-12" />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => {
                      const lineTotal = n(line.quantity) * n(line.unit_cost);
                      return (
                        <tr key={line.key} className="border-b border-line align-top last:border-0">
                          <td className="px-4 py-3">
                            <p className="font-medium text-ink">{line.name}</p>
                            <p className="font-mono text-[11px] text-muted">
                              {line.sku}
                              {line.on_hand !== null && <span className="ml-2 font-sans">· {qty(line.on_hand, line.unit)} on hand</span>}
                            </p>
                            {(err(`items.${index}.product_id`) || err(`items.${index}.quantity`) || err(`items.${index}.unit_cost`)) && (
                              <p className="mt-1 text-xs font-medium text-red-500">
                                {err(`items.${index}.product_id`) ?? err(`items.${index}.quantity`) ?? err(`items.${index}.unit_cost`)}
                              </p>
                            )}
                          </td>
                          <td className="px-2 py-2.5">
                            <CellInput
                              ariaLabel={`Quantity for ${line.name}`}
                              value={line.quantity}
                              onChange={(value) => updateLine(line.key, { quantity: value })}
                              suffix={line.unit ?? undefined}
                              invalid={!!err(`items.${index}.quantity`)}
                            />
                          </td>
                          <td className="px-2 py-2.5">
                            <CellInput
                              ariaLabel={`Unit cost for ${line.name}`}
                              value={line.unit_cost}
                              onChange={(value) => updateLine(line.key, { unit_cost: value })}
                              invalid={!!err(`items.${index}.unit_cost`)}
                            />
                          </td>
                          <td className="px-2 py-2.5">
                            <CellInput ariaLabel={`Tax rate for ${line.name}`} value={line.tax_rate} onChange={(value) => updateLine(line.key, { tax_rate: value })} suffix="%" />
                          </td>
                          <td className="tabular px-4 py-3 text-right font-semibold text-ink">{money(lineTotal)}</td>
                          <td data-cell="actions" className="py-2.5 pr-2">
                            <button
                              type="button"
                              onClick={() => setLines((current) => current.filter((l) => l.key !== line.key))}
                              className="rounded-lg p-2 text-muted transition hover:bg-red-500/10 hover:text-red-600"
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
            {err("items") && lines.length === 0 && <p className="text-xs font-medium text-red-500">{err("items")}</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Notes" description="Internal notes or delivery instructions." />
          <CardBody>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="e.g. Deliver to dock 2, call ahead." />
          </CardBody>
        </Card>
      </div>

      <div>
        <div className="space-y-4 xl:sticky xl:top-24">
          <Card className="overflow-hidden">
            <div className="relative border-b border-line bg-surface-2 px-5 py-4">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Order summary</p>
              <p className="tabular mt-1 text-3xl font-bold tracking-tight">{money(total)}</p>
              <p className="mt-0.5 text-xs text-muted">
                {selectedSupplier ? `${selectedSupplier.name} · ${selectedSupplier.payment_terms} day terms` : "No supplier selected"}
              </p>
            </div>
            <CardBody className="pt-4">
              <TotalsList
                rows={[
                  { label: "Subtotal", value: money(subtotal) },
                  { label: "Tax", value: money(tax) },
                  {
                    label: "Shipping",
                    value: (
                      <CellInput ariaLabel="Shipping" value={shipping} onChange={setShipping} className="w-32" invalid={!!err("shipping")} />
                    ),
                  },
                  { label: "Total", value: money(total), strong: true },
                ]}
              />
              <div className="mt-5 space-y-3">
                <ErrorBanner message={generalError} />
                <Button type="submit" className="w-full" size="lg" loading={save.isPending} icon={<Save className="h-4 w-4" />} disabled={lines.length === 0}>
                  {order ? "Save changes" : "Save as draft"}
                </Button>
                <Button variant="secondary" className="w-full" onClick={() => router.back()}>
                  Cancel
                </Button>
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs text-muted">
                <CalendarClock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Drafts don’t affect stock. Mark the order as sent, then receive goods to add them to inventory.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </form>
  );
}
