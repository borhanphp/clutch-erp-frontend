"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  ClipboardList,
  DollarSign,
  Package,
  Percent,
  Plus,
  ShoppingCart,
  Store,
  Warehouse,
  Wallet,
} from "lucide-react";
import { http } from "@/lib/api";
import { ago, delta, money, num, percent, qty } from "@/lib/format";
import { useScopedQuery } from "@/lib/hooks";
import type { DashboardPayload } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { MovementBadge } from "@/components/ui/badge";
import { ProgressBar, Skeleton, StatCard } from "@/components/ui/misc";
import { TrendChart } from "@/components/charts/trend-chart";
import { MeterList } from "@/components/charts/meter-list";

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { user, company, branch } = useSession();
  const { data, isLoading } = useScopedQuery(["dashboard"], () => http.get<DashboardPayload>("dashboard"));
  const k = data?.kpis;

  const salesTotal = data?.trend.reduce((sum, d) => sum + d.sales, 0) ?? 0;
  const purchaseTotal = data?.trend.reduce((sum, d) => sum + d.purchases, 0) ?? 0;
  const alerts = (k?.low_stock ?? 0) + (k?.out_of_stock ?? 0);

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-7">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-brand" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-medium text-muted">
              {greeting()}, {user.name.split(" ")[0]}
            </p>
            <h1 className="mt-1 text-[28px] leading-tight font-bold tracking-tight">
              {company.name}
              <span className="text-muted"> · </span>
              <span className="text-brand">{branch?.name ?? "All branches"}</span>
            </h1>
            <p className="mt-1.5 text-sm text-muted">Here’s what’s happening across your inventory today.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/purchasing/orders/new" variant="secondary" icon={<ClipboardList className="h-4 w-4" />}>
              New purchase
            </ButtonLink>
            <ButtonLink href="/sales/orders/new" icon={<Plus className="h-4 w-4" />}>
              New sale
            </ButtonLink>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Inventory value"
          value={money(k?.stock_value)}
          icon={<Wallet className="h-[18px] w-[18px]" />}
          tone="brand"
          hint={k ? `${num(k.total_units, { maximumFractionDigits: 0 })} units · ${k.products} products` : undefined}
          loading={isLoading}
        />
        <StatCard
          label="Revenue this month, before tax"
          value={money(k?.revenue_month)}
          icon={<DollarSign className="h-[18px] w-[18px]" />}
          tone="green"
          delta={k ? delta(k.revenue_month, k.revenue_previous) : null}
          deltaLabel={k && k.repairs_revenue_month !== 0 ? `vs same period last month · ${money(k.repairs_revenue_month)} from repairs` : "vs same period last month"}
          loading={isLoading}
        />
        <StatCard
          label="Gross margin"
          value={percent(k?.gross_margin_month)}
          icon={<Percent className="h-[18px] w-[18px]" />}
          tone="violet"
          hint={k ? `${k.orders_month} sale${k.orders_month === 1 ? "" : "s"} · ${k.repairs_month} repair${k.repairs_month === 1 ? "" : "s"} this month` : undefined}
          loading={isLoading}
        />
        <StatCard
          label="Stock alerts"
          value={alerts}
          icon={<AlertTriangle className="h-[18px] w-[18px]" />}
          tone={alerts > 0 ? "amber" : "green"}
          hint={k ? `${k.low_stock} low · ${k.out_of_stock} out of stock` : undefined}
          loading={isLoading}
        />
      </div>

      {/* Trend + pending */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Income vs purchases"
            description="Sales and repairs before tax, and goods received, last 30 days"
            action={
              <div className="flex gap-5 text-right">
                <LegendTotal color="var(--series-1)" label="Sales & repairs" value={money(salesTotal, { compact: true })} />
                <LegendTotal color="var(--series-2)" label="Purchases" value={money(purchaseTotal, { compact: true })} />
              </div>
            }
          />
          <CardBody>
            {isLoading ? (
              <Skeleton className="h-[280px] w-full rounded-xl" />
            ) : (
              <TrendChart
                data={data?.trend ?? []}
                series={[
                  { key: "sales", label: "Sales & repairs", color: "var(--series-1)" },
                  { key: "purchases", label: "Purchases", color: "var(--series-2)" },
                ]}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Needs attention" description="Open work in this scope" />
          <CardBody className="space-y-2.5">
            <PendingRow
              href="/purchasing/orders"
              icon={<ClipboardList className="h-4 w-4" />}
              tone="bg-sky-500/10 text-sky-600 dark:text-sky-400"
              label="Purchase orders awaiting delivery"
              value={data?.pending.purchase_orders}
            />
            <PendingRow
              href="/sales/orders"
              icon={<ShoppingCart className="h-4 w-4" />}
              tone="bg-brand/10 text-brand"
              label="Sales orders to fulfil"
              value={data?.pending.sales_orders}
            />
            <PendingRow
              href="/inventory/transfers"
              icon={<ArrowLeftRight className="h-4 w-4" />}
              tone="bg-amber-500/10 text-amber-600 dark:text-amber-400"
              label="Incoming transfers in transit"
              value={data?.pending.incoming_transfers}
            />
            <div className="mt-4 rounded-xl bg-surface-2 p-4">
              <div className="flex items-baseline justify-between">
                <p className="text-xs font-medium text-muted">Purchases received this month</p>
                {k && <DeltaText value={delta(k.purchases_month, k.purchases_previous)} />}
              </div>
              <p className="tabular mt-1 text-xl font-bold">{money(k?.purchases_month)}</p>
              <ProgressBar className="mt-3" value={k?.purchases_month ?? 0} max={Math.max(k?.purchases_month ?? 0, k?.revenue_month ?? 0)} tone="amber" />
              <p className="mt-1.5 text-[11px] text-muted">
                {k && k.revenue_month > 0 ? `${((k.purchases_month / k.revenue_month) * 100).toFixed(0)}% of revenue spent on stock` : "No revenue yet this month"}
              </p>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Breakdown row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title="Stock value by category" description="Share of inventory at cost" />
          <CardBody>
            {isLoading ? (
              <ListSkeleton />
            ) : (
              <MeterList
                rows={(data?.categories ?? []).map((c) => ({
                  id: c.id ?? "none",
                  label: (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 rounded-sm" style={{ background: c.color }} />
                      {c.name}
                    </span>
                  ),
                  value: c.value,
                  display: money(c.value, { compact: true }),
                }))}
              />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Value by branch" description={branch ? "Selected branch" : `${data?.branches.length ?? 0} locations in scope`} />
          <CardBody>
            {isLoading ? (
              <ListSkeleton />
            ) : (
              <MeterList
                rows={(data?.branches ?? []).map((b) => ({
                  id: b.id,
                  label: (
                    <span className="inline-flex items-center gap-2">
                      {b.type === "warehouse" ? <Warehouse className="h-3.5 w-3.5 text-muted" /> : <Store className="h-3.5 w-3.5 text-muted" />}
                      {b.name}
                    </span>
                  ),
                  sublabel: `${num(b.units, { maximumFractionDigits: 0 })} units`,
                  value: b.value,
                  display: money(b.value, { compact: true }),
                }))}
              />
            )}
          </CardBody>
        </Card>

        <Card className="lg:col-span-2 xl:col-span-1">
          <CardHeader title="Top sellers" description="By revenue, last 30 days" />
          <CardBody>
            {isLoading ? (
              <ListSkeleton />
            ) : data?.top_products.length ? (
              <ol className="space-y-1">
                {data.top_products.map((p, index) => (
                  <li key={p.id}>
                    <Link href={`/catalog/products/${p.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-surface-2">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                          index === 0 ? "bg-brand text-on-brand" : "bg-surface-3 text-muted",
                        )}
                      >
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{p.name}</span>
                        <span className="block text-xs text-muted">{qty(p.quantity)} sold</span>
                      </span>
                      <span className="tabular text-sm font-semibold">{money(p.revenue, { compact: true })}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-8 text-center text-sm text-muted">No sales in the last 30 days.</p>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Lists */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Running low"
            description="Products at or below their reorder level"
            action={
              <Link href="/reports" className="text-xs font-semibold text-brand hover:underline">
                Reorder report
              </Link>
            }
          />
          <CardBody>
            {isLoading ? (
              <ListSkeleton />
            ) : data?.low_stock_items.length ? (
              <ul className="divide-y divide-line">
                {data.low_stock_items.map((p) => {
                  const ratio = p.reorder_level > 0 ? p.on_hand / p.reorder_level : 0;
                  return (
                    <li key={p.id} className="py-3 first:pt-0 last:pb-0">
                      <Link href={`/catalog/products/${p.id}`} className="block">
                        <div className="flex items-center justify-between gap-3">
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{p.name}</span>
                            <span className="block font-mono text-[11px] text-muted">{p.sku}</span>
                          </span>
                          <span className="text-right text-xs">
                            <span className={cn("block font-semibold", p.on_hand <= 0 ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400")}>
                              {qty(p.on_hand, p.unit?.short_name)}
                            </span>
                            <span className="text-muted">min {qty(p.reorder_level)}</span>
                          </span>
                        </div>
                        <ProgressBar className="mt-2" value={ratio} max={1} tone={p.on_hand <= 0 ? "red" : "amber"} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex flex-col items-center py-8 text-center">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                  <Package className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium">Stock levels look healthy</p>
                <p className="text-xs text-muted">Nothing is below its reorder level.</p>
              </div>
            )}
          </CardBody>
        </Card>

        <Card className="xl:col-span-3">
          <CardHeader
            title="Recent activity"
            description="Latest entries in the stock ledger"
            action={
              <Link href="/inventory/movements" className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                View ledger <ArrowRight className="h-3 w-3" />
              </Link>
            }
          />
          <CardBody>
            {isLoading ? (
              <ListSkeleton />
            ) : (
              <ul className="space-y-1">
                {data?.recent_movements.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
                    <span
                      className={cn(
                        "tabular flex h-9 w-14 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
                        m.quantity >= 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-red-500/10 text-red-600 dark:text-red-400",
                      )}
                    >
                      {m.quantity > 0 ? "+" : ""}
                      {qty(m.quantity)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{m.product?.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {m.branch?.name} · {m.reference_number ?? "—"} · {m.user?.name ?? "System"}
                      </span>
                    </span>
                    <span className="hidden flex-col items-end gap-1 sm:flex">
                      <MovementBadge type={m.type} />
                      <span className="text-[11px] text-muted">{ago(m.created_at)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

function LegendTotal({ color, label, value }: { color: string; label: string; value: string }) {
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

function PendingRow({ href, icon, tone, label, value }: { href: string; icon: React.ReactNode; tone: string; label: string; value?: number }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-xl border border-line px-3 py-3 transition hover:border-line-strong hover:bg-surface-2">
      <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", tone)}>{icon}</span>
      <span className="flex-1 text-sm font-medium">{label}</span>
      <span className="tabular text-lg font-bold">{value ?? "–"}</span>
      <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink" />
    </Link>
  );
}

function DeltaText({ value }: { value: number | null }) {
  if (value === null) return null;
  return (
    <span className={cn("text-xs font-semibold", value >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}>
      {value >= 0 ? "+" : ""}
      {value.toFixed(1)}%
    </span>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3.5 w-2/3" />
          <Skeleton className="h-2 w-full" />
        </div>
      ))}
    </div>
  );
}
