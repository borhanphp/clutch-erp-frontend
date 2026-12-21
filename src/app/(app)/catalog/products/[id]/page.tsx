"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { addDays, format, subDays } from "date-fns";
import { Barcode, Boxes, Pencil, Printer, Store, Tag, Target, Trash2, Wallet, Warehouse } from "lucide-react";
import { http } from "@/lib/api";
import { ago, money, num, percent, qty } from "@/lib/format";
import { useApiMutation, usePermissions, useScopedQuery, useTransientState } from "@/lib/hooks";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader, DetailRow } from "@/components/ui/card";
import { Badge, MovementBadge, StockBadge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/overlay";
import { PageHeader, Skeleton, StatCard } from "@/components/ui/misc";
import { TrendChart } from "@/components/charts/trend-chart";
import { CategoryChip, SignedQty } from "@/components/inventory/bits";
import type { ProductDetail } from "@/components/catalog/types";
import { ProductForecastCard } from "@/components/purchasing/reorder/product-forecast-card";
import { ProductPhotos } from "@/components/catalog/product-photos";

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const permissions = usePermissions();
  const [confirming, setConfirming] = useTransientState(false);

  const { data, isLoading } = useScopedQuery(["products", "detail", id], () => http.get<ProductDetail>(`products/${id}`));

  const remove = useApiMutation(() => http.delete<{ message: string; deactivated: boolean }>(`products/${id}`), {
    invalidate: [["products"], ["stock"]],
    success: (result) => result.message,
    onSuccess: (result) => {
      setConfirming(false);
      if (!result.deactivated) router.push("/catalog/products");
    },
  });

  // Gap-fill 90 days so quiet days show as zero rather than being interpolated over.
  const trend = useMemo(() => {
    const byDay = new Map((data?.trend ?? []).map((row) => [String(row.day).slice(0, 10), row]));
    const start = subDays(new Date(), 89);
    return Array.from({ length: 90 }, (_, i) => {
      const key = format(addDays(start, i), "yyyy-MM-dd");
      const row = byDay.get(key);
      return { date: key, qty_in: Number(row?.qty_in ?? 0), qty_out: Number(row?.qty_out ?? 0) };
    });
  }, [data?.trend]);

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-80" />
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 w-full rounded-2xl" />
      </div>
    );
  }

  const { product, stocks, movements } = data;
  const unit = product.unit?.short_name;
  const onHand = stocks.reduce((sum, s) => sum + s.quantity, 0);
  const value = stocks.reduce((sum, s) => sum + s.quantity * s.avg_cost, 0);
  const avgCost = onHand > 0 ? value / onHand : product.cost_price;
  const margin = product.sell_price > 0 ? ((product.sell_price - avgCost) / product.sell_price) * 100 : null;
  const totalIn = trend.reduce((sum, d) => sum + d.qty_in, 0);
  const totalOut = trend.reduce((sum, d) => sum + d.qty_out, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={product.name}
        meta={
          <>
            {!product.is_active && <Badge tone="slate">Inactive</Badge>}
            <StockBadge onHand={onHand} reorderLevel={product.reorder_level} />
          </>
        }
        description={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{product.sku}</span>
            {product.barcode && (
              <span className="inline-flex items-center gap-1">
                <Barcode className="h-3.5 w-3.5" /> <span className="font-mono">{product.barcode}</span>
              </span>
            )}
            <CategoryChip category={product.category} />
          </span>
        }
        breadcrumbs={[{ label: "Products", href: "/catalog/products" }, { label: product.sku }]}
        actions={
          <>
            <ButtonLink href={`/catalog/labels?items=${product.id}:1`} variant="ghost" icon={<Printer className="h-4 w-4" />}>
              Print labels
            </ButtonLink>
            {permissions.manageInventory && (
              <>
                <Button variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirming(true)}>
                  Delete
                </Button>
                <ButtonLink href={`/catalog/products/${product.id}/edit`} variant="secondary" icon={<Pencil className="h-4 w-4" />}>
                  Edit product
                </ButtonLink>
              </>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="On hand" value={qty(onHand, unit)} icon={<Boxes className="h-[18px] w-[18px]" />} tone="brand" hint={`Across ${stocks.length} branch${stocks.length === 1 ? "" : "es"}`} />
        <StatCard label="Stock value" value={money(value)} icon={<Wallet className="h-[18px] w-[18px]" />} tone="blue" hint={`Avg cost ${money(avgCost)}`} />
        <StatCard label="Sell price" value={money(product.sell_price)} icon={<Tag className="h-[18px] w-[18px]" />} tone="green" hint={`Margin ${percent(margin)} on avg cost`} />
        <StatCard
          label="Reorder level"
          value={qty(product.reorder_level, unit)}
          icon={<Target className="h-[18px] w-[18px]" />}
          tone={onHand <= product.reorder_level ? "amber" : "violet"}
          hint={`Reorder qty ${qty(product.reorder_quantity, unit)}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Stock in vs out"
            description="Units received and issued, last 90 days"
            action={
              <div className="flex gap-5 text-right">
                <Legend color="var(--series-1)" label="In" value={qty(totalIn, unit)} />
                <Legend color="var(--series-2)" label="Out" value={qty(totalOut, unit)} />
              </div>
            }
          />
          <CardBody>
            <TrendChart
              data={trend}
              height={260}
              format={(v) => num(v, { notation: "compact" })}
              series={[
                { key: "qty_in", label: "In", color: "var(--series-1)" },
                { key: "qty_out", label: "Out", color: "var(--series-2)" },
              ]}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Product details" />
          <CardBody>
            <dl className="divide-y divide-line">
              <DetailRow label="Unit">{product.unit ? `${product.unit.name} (${product.unit.short_name})` : "—"}</DetailRow>
              <DetailRow label="Default cost">{money(product.cost_price)}</DetailRow>
              <DetailRow label="Sell price">{money(product.sell_price)}</DetailRow>
              <DetailRow label="Tax rate">{percent(product.tax_rate, 0)}</DetailRow>
              <DetailRow label="Preferred supplier">{product.preferred_supplier?.name ?? "—"}</DetailRow>
              <DetailRow label="Auto-reorder">{product.auto_reorder ? "On" : "Off"}</DetailRow>
              {product.lead_time_days ? <DetailRow label="Lead time">{product.lead_time_days} days</DetailRow> : null}
              <DetailRow label="Negative stock">{product.allow_negative_stock ? "Allowed" : "Not allowed"}</DetailRow>
              <DetailRow label="Status">{product.is_active ? "Active" : "Inactive"}</DetailRow>
              <DetailRow label="On website">{product.is_online ? (product.is_featured ? "Yes, featured" : "Yes") : "No"}</DetailRow>
              {product.is_online && product.compare_at_price ? <DetailRow label="Was price">{money(product.compare_at_price)}</DetailRow> : null}
            </dl>
            {product.description && <p className="mt-4 rounded-xl bg-surface-2 p-3.5 text-sm whitespace-pre-line text-ink-2">{product.description}</p>}
          </CardBody>
        </Card>
      </div>

      <ProductPhotos productId={product.id} images={product.images ?? []} canEdit={permissions.manageInventory} />

      <ProductForecastCard productId={product.id} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-2">
          <CardHeader title="Stock by branch" description="Accessible branches in this company" />
          <div className="overflow-x-auto">
            <table className="table-stack w-full text-sm">
              <thead>
                <tr className="border-y border-line bg-surface-2/70 text-[11px] font-semibold tracking-wider whitespace-nowrap text-muted uppercase">
                  <th className="px-5 py-2.5 text-left">Branch</th>
                  <th className="px-3 py-2.5 text-right">On hand</th>
                  <th className="px-5 py-2.5 text-right">Value · avg cost</th>
                </tr>
              </thead>
              <tbody>
                {stocks.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-5 py-8 text-center text-muted">
                      No stock recorded yet.
                    </td>
                  </tr>
                )}
                {stocks.map((s) => {
                  const Icon = s.branch?.type === "warehouse" ? Warehouse : Store;
                  return (
                    <tr key={s.id} className="border-b border-line last:border-0">
                      <td className="px-5 py-3">
                        <span className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-muted">
                            <Icon className="h-4 w-4" />
                          </span>
                          <span>
                            <span className="block font-medium">{s.branch?.name}</span>
                            <span className="mt-0.5 block">
                              <StockBadge onHand={s.quantity} reorderLevel={product.reorder_level} />
                            </span>
                          </span>
                        </span>
                      </td>
                      <td className="tabular px-3 py-3 text-right font-semibold whitespace-nowrap">{qty(s.quantity, unit)}</td>
                      <td className="tabular px-5 py-3 text-right whitespace-nowrap">
                        <span className="block font-semibold">{money(s.quantity * s.avg_cost)}</span>
                        <span className="block text-xs text-muted">@ {money(s.avg_cost)}</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader
            title="Recent movements"
            description="Latest ledger entries in the current scope"
            action={
              <Link href="/inventory/movements" className="text-xs font-semibold text-brand hover:underline">
                Full ledger
              </Link>
            }
          />
          <CardBody>
            {movements.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No movements yet.</p>
            ) : (
              <ul className="space-y-1">
                {movements.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
                    <span className="w-16 shrink-0 text-right">
                      <SignedQty value={m.quantity} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <MovementBadge type={m.type} />
                        <span className="truncate font-mono text-xs text-ink-2">{m.reference_number ?? "—"}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-muted">
                        {m.branch?.name} · {m.user?.name ?? "System"}
                        {m.note ? ` · ${m.note}` : ""}
                      </span>
                    </span>
                    <span className="text-right text-xs">
                      <span className="tabular block font-semibold">bal {qty(m.balance_after)}</span>
                      <span className="text-muted">{ago(m.created_at)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      {confirming && (
        <ConfirmDialog
          open
          onClose={() => setConfirming(false)}
          onConfirm={() => remove.mutate(undefined)}
          loading={remove.isPending}
          title="Delete product?"
          message="Products with stock history can't be deleted — they will be deactivated instead, keeping the ledger intact."
          confirmLabel="Delete"
        />
      )}
    </div>
  );
}

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div>
      <p className="flex items-center justify-end gap-1.5 text-xs text-muted">
        <span className="h-2 w-2 rounded-full" style={{ background: color }} />
        {label}
      </p>
      <p className="tabular text-sm font-bold text-ink">{value}</p>
    </div>
  );
}
