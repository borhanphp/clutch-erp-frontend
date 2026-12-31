"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Barcode, DollarSign, Globe, Hash, TrendingUp } from "lucide-react";
import { http } from "@/lib/api";
import { money, percent } from "@/lib/format";
import { useApiMutation, useScopedQuery } from "@/lib/hooks";
import type { Category, Partner, Product, Unit } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, FormGrid, Input, Select, Switch, Textarea } from "@/components/ui/form";

interface FormState {
  name: string;
  sku: string;
  barcode: string;
  category_id: string;
  unit_id: string;
  description: string;
  cost_price: string;
  sell_price: string;
  tax_rate: string;
  reorder_level: string;
  reorder_quantity: string;
  preferred_supplier_id: string;
  lead_time_days: string;
  auto_reorder: boolean;
  allow_negative_stock: boolean;
  is_active: boolean;
  is_online: boolean;
  is_featured: boolean;
  slug: string;
  compare_at_price: string;
  online_description: string;
}

function initialState(product?: Product): FormState {
  return {
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    barcode: product?.barcode ?? "",
    category_id: product?.category_id ? String(product.category_id) : "",
    unit_id: product?.unit_id ? String(product.unit_id) : "",
    description: product?.description ?? "",
    cost_price: product ? String(product.cost_price) : "",
    sell_price: product ? String(product.sell_price) : "",
    tax_rate: product ? String(product.tax_rate) : "0",
    reorder_level: product ? String(product.reorder_level) : "0",
    reorder_quantity: product ? String(product.reorder_quantity) : "0",
    preferred_supplier_id: product?.preferred_supplier_id ? String(product.preferred_supplier_id) : "",
    lead_time_days: product?.lead_time_days ? String(product.lead_time_days) : "",
    auto_reorder: product?.auto_reorder ?? false,
    allow_negative_stock: product?.allow_negative_stock ?? false,
    is_active: product?.is_active ?? true,
    is_online: product?.is_online ?? false,
    is_featured: product?.is_featured ?? false,
    slug: product?.slug ?? "",
    compare_at_price: product?.compare_at_price != null ? String(product.compare_at_price) : "",
    online_description: product?.online_description ?? "",
  };
}

/** Create or edit a product. Navigates to the product detail on save. */
export function ProductForm({ product }: { product?: Product }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => initialState(product));
  const categories = useScopedQuery(["categories"], () => http.get<Category[]>("categories"));
  const units = useScopedQuery(["units"], () => http.get<Unit[]>("units"));
  const suppliers = useScopedQuery(["suppliers", "all"], () => http.get<Partner[]>("suppliers", { all: true }));
  const selectedSupplier = suppliers.data?.find((s) => String(s.id) === form.preferred_supplier_id);

  const save = useApiMutation(
    (payload: Record<string, unknown>) => (product ? http.put<Product>(`products/${product.id}`, payload) : http.post<Product>("products", payload)),
    {
      invalidate: [["products"], ["stock"], ["reorder"], ["online-store"]],
      success: product ? "Product updated" : "Product created",
      onSuccess: (result) => router.push(`/catalog/products/${result.id}`),
    },
  );
  const errors = save.error?.errors ?? {};
  const err = (field: string) => errors[field]?.[0];

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }));

  // An unused in-store EAN-13 (starting with 2) for products that came without a barcode.
  const [generating, setGenerating] = useState(false);
  const generateBarcode = async () => {
    setGenerating(true);
    try {
      set("barcode", (await http.get<{ barcode: string }>("products/next-barcode")).barcode);
    } finally {
      setGenerating(false);
    }
  };

  const cost = Number(form.cost_price) || 0;
  const price = Number(form.sell_price) || 0;
  const margin = price > 0 ? ((price - cost) / price) * 100 : null;
  const markup = cost > 0 ? ((price - cost) / cost) * 100 : null;
  const shopPrice = Math.round(price * (1 + (Number(form.tax_rate) || 0) / 100) * 100) / 100;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({
      name: form.name,
      sku: form.sku,
      barcode: form.barcode || null,
      category_id: form.category_id ? Number(form.category_id) : null,
      unit_id: form.unit_id ? Number(form.unit_id) : null,
      description: form.description || null,
      cost_price: form.cost_price === "" ? null : Number(form.cost_price),
      sell_price: form.sell_price === "" ? null : Number(form.sell_price),
      tax_rate: form.tax_rate === "" ? 0 : Number(form.tax_rate),
      reorder_level: form.reorder_level === "" ? 0 : Number(form.reorder_level),
      reorder_quantity: form.reorder_quantity === "" ? 0 : Number(form.reorder_quantity),
      preferred_supplier_id: form.preferred_supplier_id ? Number(form.preferred_supplier_id) : null,
      lead_time_days: form.lead_time_days === "" ? null : Number(form.lead_time_days),
      auto_reorder: form.auto_reorder,
      allow_negative_stock: form.allow_negative_stock,
      is_active: form.is_active,
      is_online: form.is_online,
      is_featured: form.is_featured,
      slug: form.slug.trim() || null,
      compare_at_price: form.compare_at_price === "" ? null : Number(form.compare_at_price),
      online_description: form.online_description || null,
    });
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <Card>
          <CardHeader title="Basics" description="How this product is identified across documents." />
          <CardBody className="space-y-4">
            <Field label="Product name" required error={err("name")}>
              {(id) => <Input id={id} value={form.name} onChange={(e) => set("name", e.target.value)} invalid={!!err("name")} placeholder="e.g. Ergo Wireless Mouse" autoFocus />}
            </Field>
            <FormGrid>
              <Field label="SKU" required error={err("sku")} hint="Unique within the company">
                {(id) => (
                  <Input id={id} value={form.sku} onChange={(e) => set("sku", e.target.value.toUpperCase())} invalid={!!err("sku")} leading={<Hash className="h-4 w-4" />} className="font-mono" />
                )}
              </Field>
              <Field label="Barcode" error={err("barcode")} hint={form.barcode ? "Scan the pack or type the number" : "Scan the pack's barcode, or generate an in-store one"}>
                {(id) => (
                  <div className="flex gap-2">
                    <Input
                      id={id}
                      value={form.barcode}
                      onChange={(e) => set("barcode", e.target.value.trim())}
                      onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
                      invalid={!!err("barcode")}
                      leading={<Barcode className="h-4 w-4" />}
                      className="font-mono"
                    />
                    {!form.barcode && (
                      <Button variant="secondary" loading={generating} onClick={generateBarcode}>
                        Generate
                      </Button>
                    )}
                  </div>
                )}
              </Field>
              <Field label="Category" error={err("category_id")}>
                {(id) => (
                  <Select id={id} value={form.category_id} onChange={(e) => set("category_id", e.target.value)}>
                    <option value="">Uncategorised</option>
                    {categories.data?.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Unit of measure" error={err("unit_id")}>
                {(id) => (
                  <Select id={id} value={form.unit_id} onChange={(e) => set("unit_id", e.target.value)}>
                    <option value="">None</option>
                    {units.data?.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.short_name})
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </FormGrid>
            <Field label="Description" error={err("description")}>
              {(id) => <Textarea id={id} value={form.description} onChange={(e) => set("description", e.target.value)} rows={4} />}
            </Field>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Pricing" description="Cost is the default purchase price; stock is valued at weighted-average cost." />
          <CardBody>
            <FormGrid className="sm:grid-cols-3">
              <Field label="Cost price" required error={err("cost_price")}>
                {(id) => (
                  <Input id={id} type="number" min="0" step="0.01" value={form.cost_price} onChange={(e) => set("cost_price", e.target.value)} invalid={!!err("cost_price")} leading={<DollarSign className="h-4 w-4" />} />
                )}
              </Field>
              <Field label="Sell price" required error={err("sell_price")}>
                {(id) => (
                  <Input id={id} type="number" min="0" step="0.01" value={form.sell_price} onChange={(e) => set("sell_price", e.target.value)} invalid={!!err("sell_price")} leading={<DollarSign className="h-4 w-4" />} />
                )}
              </Field>
              <Field label="Tax rate" error={err("tax_rate")} hint="Added on top of the sell price. Leave 0 if you do not charge tax or the price already includes it.">
                {(id) => <Input id={id} type="number" min="0" max="100" step="0.01" value={form.tax_rate} onChange={(e) => set("tax_rate", e.target.value)} trailing="%" />}
              </Field>
            </FormGrid>
            <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-surface-2 p-4">
              <Metric label="Gross profit" value={money(price - cost)} />
              <Metric label="Margin" value={percent(margin)} tone={margin === null ? undefined : margin < 0 ? "bad" : margin < 15 ? "warn" : "good"} />
              <Metric label="Markup" value={percent(markup)} />
            </div>
            {shopPrice !== price && (
              <p className="mt-3 text-sm text-ink-2">
                Customers pay <strong>{money(shopPrice)}</strong> including tax, at the till, in repairs and in the web shop.
              </p>
            )}
          </CardBody>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Replenishment" description="When to reorder, how much, and from whom." />
          <CardBody className="space-y-4">
            <Field
              label="Reorder level"
              error={err("reorder_level")}
              hint="Minimum stock. Once there is enough sales history, the forecast can raise this limit but never lower it."
            >
              {(id) => <Input id={id} type="number" inputMode="decimal" min="0" step="any" value={form.reorder_level} onChange={(e) => set("reorder_level", e.target.value)} />}
            </Field>
            <Field label="Reorder quantity" error={err("reorder_quantity")} hint="Smallest quantity to order at a time (e.g. a carton)">
              {(id) => <Input id={id} type="number" inputMode="decimal" min="0" step="any" value={form.reorder_quantity} onChange={(e) => set("reorder_quantity", e.target.value)} />}
            </Field>
            <Field label="Preferred supplier" error={err("preferred_supplier_id")}>
              {(id) => (
                <Select id={id} value={form.preferred_supplier_id} onChange={(e) => set("preferred_supplier_id", e.target.value)} invalid={!!err("preferred_supplier_id")}>
                  <option value="">None</option>
                  {suppliers.data?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field
              label="Delivery lead time"
              error={err("lead_time_days")}
              hint={
                selectedSupplier
                  ? `Leave blank to use ${selectedSupplier.name}'s real delivery times (or ${selectedSupplier.lead_time_days ?? 7} days until there are enough)`
                  : "Leave blank to use the supplier's delivery times"
              }
            >
              {(id) => (
                <Input id={id} type="number" inputMode="numeric" min="1" max="365" value={form.lead_time_days} onChange={(e) => set("lead_time_days", e.target.value)} trailing="days" />
              )}
            </Field>
            <Switch
              checked={form.auto_reorder}
              onChange={(v) => set("auto_reorder", v)}
              label="Auto-reorder"
              description={
                form.auto_reorder && !form.preferred_supplier_id
                  ? "Choose a preferred supplier so purchase orders can be raised."
                  : "Raise a purchase order automatically when stock reaches the reorder point."
              }
            />
            {err("auto_reorder") && <p className="text-xs font-medium text-red-500">{err("auto_reorder")}</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader
            icon={<Globe className="h-[18px] w-[18px]" />}
            title="Online store"
            description={price > 0 ? `Shoppers pay ${money(shopPrice)} including tax.` : "How this product appears on your website."}
          />
          <CardBody className="space-y-4">
            <Switch
              checked={form.is_online}
              onChange={(v) => set("is_online", v)}
              label="Show on website"
              description={form.is_active ? "List this product in your online shop." : "Inactive products are never shown, even if this is on."}
            />
            {form.is_online && (
              <>
                <Switch checked={form.is_featured} onChange={(v) => set("is_featured", v)} label="Featured" description="Show on the home page and first in listings." />
                <Field label="Was price" error={err("compare_at_price")} hint="Optional. Shown crossed out next to the price when it is higher.">
                  {(id) => (
                    <Input id={id} type="number" inputMode="decimal" min="0" step="0.01" value={form.compare_at_price} onChange={(e) => set("compare_at_price", e.target.value)} invalid={!!err("compare_at_price")} />
                  )}
                </Field>
                <Field label="Web address" error={err("slug")} hint="Leave blank to make one from the product name.">
                  {(id) => (
                    <Input
                      id={id}
                      value={form.slug}
                      onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}
                      invalid={!!err("slug")}
                      leading={<span className="text-xs text-muted">/products/</span>}
                      className="pl-[5.5rem]! font-mono text-sm"
                      placeholder="fast-charger-25w"
                    />
                  )}
                </Field>
                <Field label="Website description" error={err("online_description")} hint="What shoppers read. Leave blank to use the description above.">
                  {(id) => <Textarea id={id} value={form.online_description} onChange={(e) => set("online_description", e.target.value)} rows={5} />}
                </Field>
              </>
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Settings" />
          <CardBody className="space-y-4">
            <Switch checked={form.is_active} onChange={(v) => set("is_active", v)} label="Active" description="Inactive products are hidden from pickers." />
            <Switch
              checked={form.allow_negative_stock}
              onChange={(v) => set("allow_negative_stock", v)}
              label="Allow negative stock"
              description="Permit sales and transfers beyond the quantity on hand."
            />
          </CardBody>
        </Card>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" className="flex-1" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" loading={save.isPending}>
            {product ? "Save changes" : "Create product"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Metric({ label, value, tone }: { label: string; value: string; tone?: "good" | "warn" | "bad" }) {
  return (
    <div>
      <p className="flex items-center gap-1 text-[11px] font-medium text-muted">
        <TrendingUp className="h-3 w-3" /> {label}
      </p>
      <p
        className={cn(
          "tabular mt-0.5 text-base font-bold",
          tone === "good" && "text-emerald-600 dark:text-emerald-400",
          tone === "warn" && "text-amber-600 dark:text-amber-400",
          tone === "bad" && "text-red-600 dark:text-red-400",
        )}
      >
        {value}
      </p>
    </div>
  );
}
