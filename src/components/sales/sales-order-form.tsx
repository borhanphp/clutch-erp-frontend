"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Info, PackagePlus, Save, ShoppingBag, Trash2 } from "lucide-react";
import { http } from "@/lib/api";
import { money, qty, today } from "@/lib/format";
import { useApiMutation, useScopedQuery } from "@/lib/hooks";
import type { SalesOrder } from "@/lib/types";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { ProductPicker, type LookupProduct } from "@/components/inventory/product-picker";
import { CellInput, ErrorBanner, TotalsList, n } from "@/components/documents/parts";

interface CustomerOption {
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
  /** On hand at the selected branch when the product was added; null when unknown. */
  on_hand: number | null;
  allow_negative: boolean;
  quantity: string;
  unit_price: string;
  discount: string;
  tax_rate: string;
}

function linesFrom(order: SalesOrder | undefined): Line[] {
  return (order?.items ?? []).map((item) => ({
    key: `item-${item.id}`,
    product_id: item.product_id,
    name: item.product?.name ?? `Product #${item.product_id}`,
    sku: item.product?.sku ?? "",
    unit: item.product?.unit?.short_name ?? null,
    on_hand: null,
    allow_negative: false,
    quantity: String(item.quantity),
    unit_price: String(item.unit_price),
    discount: String(item.discount),
    tax_rate: String(item.tax_rate),
  }));
}

export function SalesOrderForm({ order }: { order?: SalesOrder }) {
  const router = useRouter();
  const { company, branch } = useSession();

  const [customerId, setCustomerId] = useState<string>(order?.customer_id ? String(order.customer_id) : "");
  const [branchId, setBranchId] = useState<string>(String(order?.branch_id ?? branch?.id ?? company.branches[0]?.id ?? ""));
  const [orderDate, setOrderDate] = useState(order?.order_date ?? today());
  const [reference, setReference] = useState(order?.customer_reference ?? "");
  const [notes, setNotes] = useState(order?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(() => linesFrom(order));

  const customers = useScopedQuery(["customers", "all"], () => http.get<CustomerOption[]>("customers", { all: 1 }), { staleTime: 60_000 });

  const save = useApiMutation(
    (body: Record<string, unknown>) => (order ? http.put<SalesOrder>(`sales-orders/${order.id}`, body) : http.post<SalesOrder>("sales-orders", body)),
    {
      invalidate: [["sales-orders"], ["dashboard"], ["customers"]],
      success: (result) => (order ? `${result.number} updated` : `${result.number} created as draft`),
      onSuccess: (result) => router.push(`/sales/orders/${result.id}`),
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
          allow_negative: product.allow_negative_stock,
          quantity: "1",
          unit_price: String(product.sell_price),
          discount: "0",
          tax_rate: String(product.tax_rate ?? 0),
        },
      ];
    });
  };

  const updateLine = (key: string, patch: Partial<Line>) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  const gross = (line: Line) => n(line.quantity) * n(line.unit_price);
  const net = (line: Line) => Math.max(0, gross(line) - n(line.discount));
  const subtotal = lines.reduce((sum, line) => sum + gross(line), 0);
  const discount = lines.reduce((sum, line) => sum + Math.min(n(line.discount), gross(line)), 0);
  const tax = lines.reduce((sum, line) => sum + net(line) * (n(line.tax_rate) / 100), 0);
  const total = subtotal - discount + tax;
  const shortLines = lines.filter((line) => line.on_hand !== null && !line.allow_negative && n(line.quantity) > line.on_hand);

  const selectedCustomer = customers.data?.find((c) => String(c.id) === customerId);
  const selectedBranch = company.branches.find((b) => String(b.id) === branchId);

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    save.mutate({
      customer_id: customerId ? Number(customerId) : null,
      branch_id: branchId ? Number(branchId) : null,
      order_date: orderDate,
      customer_reference: reference || null,
      notes: notes || null,
      items: lines.map((line) => ({
        product_id: line.product_id,
        quantity: n(line.quantity),
        unit_price: n(line.unit_price),
        discount: n(line.discount),
        tax_rate: n(line.tax_rate),
      })),
    });
  };

  const generalError = save.error && (save.error.field("items") ?? (Object.keys(save.error.errors).length === 0 ? save.error.message : null));

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <Card>
          <CardHeader title="Order details" description="Who is buying and which branch the goods ship from." icon={<ShoppingBag className="h-[18px] w-[18px]" />} />
          <CardBody>
            <FormGrid>
              <Field label="Customer" hint="Leave empty for a walk-in sale" error={err("customer_id")}>
                {(id) => (
                  <Select id={id} value={customerId} onChange={(e) => setCustomerId(e.target.value)} invalid={!!err("customer_id")}>
                    <option value="">{customers.isLoading ? "Loading customers…" : "Walk-in customer"}</option>
                    {customers.data?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.code ? ` (${c.code})` : ""}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Ship from branch" required error={err("branch_id")}>
                {(id) => (
                  <Select
                    id={id}
                    value={branchId}
                    onChange={(e) => {
                      setBranchId(e.target.value);
                      // Availability was looked up for the previous branch.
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
              <Field label="Customer reference" hint="Their PO or job number" error={err("customer_reference")}>
                {(id) => <Input id={id} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="e.g. PO-7781" />}
              </Field>
            </FormGrid>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Line items"
            description={lines.length ? `${lines.length} product${lines.length === 1 ? "" : "s"} · availability shown for ${selectedBranch?.name ?? "the branch"}` : "Add the products you are selling."}
            icon={<PackagePlus className="h-[18px] w-[18px]" />}
          />
          <CardBody className="space-y-4">
            <ProductPicker onSelect={addProduct} branchId={branchId ? Number(branchId) : null} priceField="sell_price" placeholder="Add a product — search by name, SKU or barcode…" />
            {lines.length === 0 ? (
              <div className="rounded-xl border border-dashed border-line">
                <EmptyState icon={<PackagePlus className="h-6 w-6" />} title="No lines yet" description="Search above to add products to this order." />
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[760px] table-stack text-sm">
                  <thead>
                    <tr className="border-b border-line bg-surface-2/70 text-[11px] font-semibold tracking-wider text-muted uppercase">
                      <th className="px-4 py-2.5 text-left">Product</th>
                      <th className="w-28 px-2 py-2.5 text-right">Qty</th>
                      <th className="w-28 px-2 py-2.5 text-right">Price</th>
                      <th className="w-28 px-2 py-2.5 text-right">Discount</th>
                      <th className="w-20 px-2 py-2.5 text-right">Tax</th>
                      <th className="w-28 px-4 py-2.5 text-right">Total</th>
                      <th className="w-12" />
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((line, index) => {
                      const short = line.on_hand !== null && !line.allow_negative && n(line.quantity) > line.on_hand;
                      const lineError = err(`items.${index}.product_id`) ?? err(`items.${index}.quantity`) ?? err(`items.${index}.unit_price`) ?? err(`items.${index}.discount`);
                      return (
                        <tr key={line.key} className="border-b border-line align-top last:border-0">
                          <td className="px-4 py-3">
                            <p className="font-medium text-ink">{line.name}</p>
                            <p className="font-mono text-[11px] text-muted">
                              {line.sku}
                              {line.on_hand !== null && (
                                <span className={short ? "ml-2 font-sans font-semibold text-amber-600 dark:text-amber-400" : "ml-2 font-sans"}>
                                  · {qty(line.on_hand, line.unit)} available
                                </span>
                              )}
                            </p>
                            {short && (
                              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                                <AlertTriangle className="h-3 w-3" /> Exceeds stock at this branch — it can be saved but not fulfilled.
                              </p>
                            )}
                            {lineError && <p className="mt-1 text-xs font-medium text-red-500">{lineError}</p>}
                          </td>
                          <td className="px-2 py-2.5">
                            <CellInput
                              ariaLabel={`Quantity for ${line.name}`}
                              value={line.quantity}
                              onChange={(value) => updateLine(line.key, { quantity: value })}
                              suffix={line.unit ?? undefined}
                              invalid={short || !!err(`items.${index}.quantity`)}
                            />
                          </td>
                          <td className="px-2 py-2.5">
                            <CellInput ariaLabel={`Unit price for ${line.name}`} value={line.unit_price} onChange={(value) => updateLine(line.key, { unit_price: value })} />
                          </td>
                          <td className="px-2 py-2.5">
                            <CellInput ariaLabel={`Discount for ${line.name}`} value={line.discount} onChange={(value) => updateLine(line.key, { discount: value })} />
                          </td>
                          <td className="px-2 py-2.5">
                            <CellInput ariaLabel={`Tax rate for ${line.name}`} value={line.tax_rate} onChange={(value) => updateLine(line.key, { tax_rate: value })} suffix="%" />
                          </td>
                          <td className="tabular px-4 py-3 text-right font-semibold text-ink">{money(net(line))}</td>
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
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Notes" description="Shown on the order for your team." />
          <CardBody>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="e.g. Customer will collect from the front counter." />
          </CardBody>
        </Card>
      </div>

      <div>
        <div className="space-y-4 xl:sticky xl:top-24">
          <Card className="overflow-hidden">
            <div className="relative border-b border-line bg-surface-2 px-5 py-4">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Order summary</p>
              <p className="tabular mt-1 text-3xl font-bold tracking-tight">{money(total)}</p>
              <p className="mt-0.5 text-xs text-muted">{selectedCustomer ? `${selectedCustomer.name} · ${selectedCustomer.payment_terms} day terms` : "Walk-in customer"}</p>
            </div>
            <CardBody className="pt-4">
              <TotalsList
                rows={[
                  { label: "Subtotal", value: money(subtotal) },
                  { label: "Discounts", value: discount > 0 ? `−${money(discount)}` : money(0), muted: discount === 0 },
                  { label: "Tax", value: money(tax) },
                  { label: "Total", value: money(total), strong: true },
                ]}
              />
              {shortLines.length > 0 && (
                <p className="mt-4 flex items-start gap-2 rounded-xl bg-amber-500/10 px-3 py-2.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {shortLines.length} line{shortLines.length === 1 ? "" : "s"} exceed{shortLines.length === 1 ? "s" : ""} available stock.
                </p>
              )}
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
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Drafts reserve nothing. Confirm to check availability, then fulfil to ship and deduct stock.
              </p>
            </CardBody>
          </Card>
        </div>
      </div>
    </form>
  );
}
