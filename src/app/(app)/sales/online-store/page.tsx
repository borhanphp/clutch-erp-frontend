"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CheckCircle2, CircleAlert, Globe, ImageOff, Lock, Mail, Package, Phone, Save, Store, Truck } from "lucide-react";
import { http } from "@/lib/api";
import { money } from "@/lib/format";
import { useApiMutation, usePermissions, useScopedQuery } from "@/lib/hooks";
import type { Branch, OnlineStoreSettings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, FormGrid, Input, Select, Switch } from "@/components/ui/form";
import { PageHeader, Skeleton } from "@/components/ui/misc";

type DirectoryBranch = Pick<Branch, "id" | "name" | "code" | "type" | "city">;

export default function OnlineStorePage() {
  const { data, isLoading } = useScopedQuery(["online-store"], () => http.get<OnlineStoreSettings>("online-store"));
  const branches = useScopedQuery(["branch-directory"], () => http.get<{ data: DirectoryBranch[] }>("branch-directory").then((r) => r.data));

  return (
    <div>
      <PageHeader
        title="Online store"
        description="Your company's website: what it sells, where orders ship from and what delivery costs."
        breadcrumbs={[{ label: "Sales" }, { label: "Online store" }]}
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {isLoading || !data ? (
            <Card className="space-y-4 p-6">
              {Array.from({ length: 7 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </Card>
          ) : (
            <StoreForm key={data.id} store={data} branches={branches.data ?? []} />
          )}
        </div>
        <StoreSummary store={data} />
      </div>
    </div>
  );
}

function StoreForm({ store, branches }: { store: OnlineStoreSettings; branches: DirectoryBranch[] }) {
  const { manageCompanies } = usePermissions();
  const readOnly = !manageCompanies;
  const [form, setForm] = useState({
    is_enabled: store.is_enabled,
    name: store.name,
    slug: store.slug,
    domain: store.domain ?? "",
    tagline: store.tagline ?? "",
    fulfilment_branch_id: store.fulfilment_branch_id ? String(store.fulfilment_branch_id) : "",
    contact_phone: store.contact_phone ?? "",
    contact_email: store.contact_email ?? "",
    address: store.address ?? "",
    delivery_charge_inside: String(store.delivery_charge_inside),
    delivery_charge_outside: String(store.delivery_charge_outside),
    free_delivery_over: store.free_delivery_over != null ? String(store.free_delivery_over) : "",
    cash_on_delivery: store.cash_on_delivery,
    low_stock_threshold: String(store.low_stock_threshold),
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useApiMutation((body: Record<string, unknown>) => http.put<OnlineStoreSettings>("online-store", body), {
    invalidate: [["online-store"]],
    success: "Online store saved",
  });
  const err = (field: string) => save.error?.field(field);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({
      ...form,
      domain: form.domain.trim() || null,
      tagline: form.tagline || null,
      fulfilment_branch_id: form.fulfilment_branch_id ? Number(form.fulfilment_branch_id) : null,
      contact_phone: form.contact_phone || null,
      contact_email: form.contact_email || null,
      address: form.address || null,
      delivery_charge_inside: Number(form.delivery_charge_inside) || 0,
      delivery_charge_outside: Number(form.delivery_charge_outside) || 0,
      free_delivery_over: form.free_delivery_over === "" ? null : Number(form.free_delivery_over),
      low_stock_threshold: Number(form.low_stock_threshold) || 0,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <Card>
        <CardHeader
          icon={<Globe className="h-[18px] w-[18px]" />}
          title="Shop"
          description="Name and web address shoppers see."
          action={
            readOnly && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-3 px-2.5 py-1 text-xs font-semibold text-muted">
                <Lock className="h-3 w-3" /> Read only
              </span>
            )
          }
        />
        <CardBody>
          <fieldset disabled={readOnly} className="space-y-4">
            <div className={cn("rounded-xl border p-4", form.is_enabled ? "border-brand/30 bg-brand/5" : "border-line bg-surface-2")}>
              <Switch
                checked={form.is_enabled}
                onChange={(v) => set("is_enabled", v)}
                label="Shop is open"
                description={form.is_enabled ? "Your website shows products and takes orders." : "Your website shows a 'not found' page until you open it."}
              />
            </div>
            <FormGrid>
              <Field label="Shop name" required error={err("name")}>
                {(id) => <Input id={id} value={form.name} onChange={(e) => set("name", e.target.value)} invalid={!!err("name")} />}
              </Field>
              <Field label="Tagline" error={err("tagline")} hint="One line under the name on the home page">
                {(id) => <Input id={id} value={form.tagline} onChange={(e) => set("tagline", e.target.value)} placeholder="Phones, parts and accessories" />}
              </Field>
              <Field label="Shop code" required error={err("slug")} hint="Set this as STORE in the website's settings">
                {(id) => (
                  <Input
                    id={id}
                    value={form.slug}
                    onChange={(e) => set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))}
                    invalid={!!err("slug")}
                    className="font-mono"
                  />
                )}
              </Field>
              <Field label="Website domain" error={err("domain")} hint="Optional, e.g. shop.example.com">
                {(id) => (
                  <Input id={id} value={form.domain} onChange={(e) => set("domain", e.target.value.trim())} invalid={!!err("domain")} leading={<Globe className="h-4 w-4" />} placeholder="shop.example.com" />
                )}
              </Field>
            </FormGrid>
          </fieldset>
        </CardBody>
      </Card>

      <Card>
        <CardHeader icon={<Truck className="h-[18px] w-[18px]" />} title="Orders & delivery" description="Where online orders are packed and what delivery costs." />
        <CardBody>
          <fieldset disabled={readOnly} className="space-y-4">
            <Field label="Ships from" required={form.is_enabled} error={err("fulfilment_branch_id")} hint="The website shows this branch's stock, and online orders take stock from it.">
              {(id) => (
                <Select id={id} value={form.fulfilment_branch_id} onChange={(e) => set("fulfilment_branch_id", e.target.value)} invalid={!!err("fulfilment_branch_id")}>
                  <option value="">Choose a branch…</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label="Delivery inside Dhaka" required error={err("delivery_charge_inside")}>
                {(id) => <Input id={id} type="number" inputMode="decimal" min="0" step="1" value={form.delivery_charge_inside} onChange={(e) => set("delivery_charge_inside", e.target.value)} />}
              </Field>
              <Field label="Delivery outside Dhaka" required error={err("delivery_charge_outside")}>
                {(id) => <Input id={id} type="number" inputMode="decimal" min="0" step="1" value={form.delivery_charge_outside} onChange={(e) => set("delivery_charge_outside", e.target.value)} />}
              </Field>
              <Field label="Free delivery over" error={err("free_delivery_over")} hint="Leave blank for never">
                {(id) => <Input id={id} type="number" inputMode="decimal" min="0" step="1" value={form.free_delivery_over} onChange={(e) => set("free_delivery_over", e.target.value)} />}
              </Field>
            </div>
            <FormGrid>
              <Field label="Show 'only N left' at or below" error={err("low_stock_threshold")} hint="Above this, shoppers just see 'In stock'">
                {(id) => <Input id={id} type="number" inputMode="numeric" min="0" max="1000" value={form.low_stock_threshold} onChange={(e) => set("low_stock_threshold", e.target.value)} />}
              </Field>
            </FormGrid>
            <Switch checked={form.cash_on_delivery} onChange={(v) => set("cash_on_delivery", v)} label="Cash on delivery" description="Shoppers pay the courier when the order arrives." />
          </fieldset>
        </CardBody>
      </Card>

      <Card>
        <CardHeader icon={<Phone className="h-[18px] w-[18px]" />} title="Contact details" description="Shown in the website footer and on order pages." />
        <CardBody>
          <fieldset disabled={readOnly}>
            <FormGrid>
              <Field label="Phone" error={err("contact_phone")}>
                {(id) => <Input id={id} value={form.contact_phone} onChange={(e) => set("contact_phone", e.target.value)} leading={<Phone className="h-4 w-4" />} />}
              </Field>
              <Field label="Email" error={err("contact_email")}>
                {(id) => <Input id={id} type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} leading={<Mail className="h-4 w-4" />} invalid={!!err("contact_email")} />}
              </Field>
              <Field label="Address" error={err("address")} className="sm:col-span-2">
                {(id) => <Input id={id} value={form.address} onChange={(e) => set("address", e.target.value)} />}
              </Field>
            </FormGrid>
          </fieldset>
        </CardBody>
        {!readOnly && (
          <div className="flex justify-end border-t border-line bg-surface-2 px-5 py-3.5">
            <Button type="submit" loading={save.isPending} icon={<Save className="h-4 w-4" />}>
              Save changes
            </Button>
          </div>
        )}
      </Card>
    </form>
  );
}

function StoreSummary({ store }: { store?: OnlineStoreSettings }) {
  const address = store?.domain ? `https://${store.domain}` : null;
  const missingPhotos = store?.stats.published_without_photos ?? 0;

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-sidebar p-6 text-white shadow-card">
        <p className="text-[11px] font-bold tracking-[0.12em] text-[var(--sidebar-accent)] uppercase">Website</p>
        <p className="mt-2 text-2xl font-bold tracking-tight">{store?.name ?? "—"}</p>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-stone-400">
          {store?.is_enabled ? <CheckCircle2 className="h-4 w-4 text-[var(--sidebar-accent)]" /> : <CircleAlert className="h-4 w-4 text-amber-400" />}
          {store?.is_enabled ? "Open for shoppers" : "Closed"}
        </p>
        {address && (
          <a href={address} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--sidebar-accent)] hover:underline">
            <Globe className="h-4 w-4" /> {store?.domain}
          </a>
        )}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <Package className="h-4 w-4 text-[var(--sidebar-accent)]" />
            <p className="tabular mt-2 text-xl font-bold">{store?.stats.published_products ?? "–"}</p>
            <p className="text-[11px] text-stone-400">Products on website</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
            <ImageOff className="h-4 w-4 text-[var(--sidebar-accent)]" />
            <p className="tabular mt-2 text-xl font-bold">{store ? missingPhotos : "–"}</p>
            <p className="text-[11px] text-stone-400">Without photos</p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader icon={<Store className="h-[18px] w-[18px]" />} title="Getting products online" />
        <CardBody className="space-y-3 text-sm text-ink-2">
          <p>
            Open a product and switch on <span className="font-semibold text-ink">Show on website</span>, then add photos on its page. On{" "}
            <Link href="/catalog/products" className="font-semibold text-brand hover:underline">
              Products
            </Link>
            , the <span className="font-semibold text-ink">Website</span> filter shows what is and isn&apos;t online.
          </p>
          <p>Prices on the website include tax. Categories can be hidden from the website from the Categories page.</p>
          {store && (
            <p>
              Delivery: {money(store.delivery_charge_inside)} inside Dhaka, {money(store.delivery_charge_outside)} outside
              {store.free_delivery_over ? `, free over ${money(store.free_delivery_over)}` : ""}.
            </p>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
