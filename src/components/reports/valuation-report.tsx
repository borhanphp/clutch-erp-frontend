"use client";

import { Boxes, Coins, Tag, TrendingUp, Store, Warehouse } from "lucide-react";
import { http } from "@/lib/api";
import { money, num, percent, qty } from "@/lib/format";
import { useScopedQuery } from "@/lib/hooks";
import { useSession } from "@/providers/session-provider";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/misc";
import { DataTable, type Column } from "@/components/ui/table";
import { MeterList } from "@/components/charts/meter-list";
import { ExportButton, ShareBar } from "./shared";

interface ValuationRow {
  id: number | null;
  name: string;
  code?: string;
  color?: string;
  sku?: string;
  skus?: number;
  units: number;
  cost_value: number;
  retail_value: number;
}

interface Valuation {
  branches: ValuationRow[];
  categories: ValuationRow[];
  products: ValuationRow[];
  totals: { units: number; cost_value: number; retail_value: number };
}

export function ValuationReport() {
  const { company } = useSession();
  const { data, isLoading } = useScopedQuery(["reports", "valuation"], () => http.get<Valuation>("reports/valuation"));
  const branchType = (id: number | null) => company.branches.find((b) => b.id === id)?.type;

  const cost = Number(data?.totals.cost_value ?? 0);
  const retail = Number(data?.totals.retail_value ?? 0);
  const margin = retail - cost;
  const products = (data?.products ?? []).slice(0, 50);

  const branchColumns: Column<ValuationRow>[] = [
    {
      key: "branch",
      header: "Branch",
      cell: (row) => (
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-3 text-muted">
            {branchType(row.id) === "warehouse" ? <Warehouse className="h-4 w-4" /> : <Store className="h-4 w-4" />}
          </span>
          <span>
            <span className="block font-medium">{row.name}</span>
            <span className="block font-mono text-[11px] text-muted">{row.code}</span>
          </span>
        </div>
      ),
    },
    { key: "skus", header: "SKUs", align: "right", cell: (row) => <span className="tabular">{num(row.skus)}</span> },
    { key: "units", header: "Units", align: "right", cell: (row) => <span className="tabular">{qty(row.units)}</span> },
    { key: "cost", header: "Cost value", align: "right", cell: (row) => <span className="tabular font-semibold">{money(row.cost_value)}</span> },
    { key: "share", header: "Share", align: "right", cell: (row) => <ShareBar value={Number(row.cost_value)} total={cost} /> },
  ];

  const productColumns: Column<ValuationRow>[] = [
    {
      key: "product",
      header: "Product",
      cell: (row) => (
        <span>
          <span className="block font-medium">{row.name}</span>
          <span className="block font-mono text-[11px] text-muted">{row.sku}</span>
        </span>
      ),
    },
    { key: "units", header: "Units", align: "right", cell: (row) => <span className="tabular">{qty(row.units)}</span> },
    { key: "cost", header: "Cost value", align: "right", cell: (row) => <span className="tabular font-semibold">{money(row.cost_value)}</span> },
    { key: "retail", header: "Retail value", align: "right", cell: (row) => <span className="tabular">{money(row.retail_value)}</span> },
    {
      key: "margin",
      header: "Potential margin",
      align: "right",
      cell: (row) => {
        const m = Number(row.retail_value) - Number(row.cost_value);
        return <span className="tabular text-emerald-600 dark:text-emerald-400">{money(m)}</span>;
      },
    },
    { key: "share", header: "Share of cost", align: "right", cell: (row) => <ShareBar value={Number(row.cost_value)} total={cost} /> },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Inventory at cost" value={money(cost)} icon={<Coins className="h-[18px] w-[18px]" />} tone="brand" loading={isLoading} hint="Weighted-average cost" />
        <StatCard label="Inventory at retail" value={money(retail)} icon={<Tag className="h-[18px] w-[18px]" />} tone="blue" loading={isLoading} hint="At current sell prices" />
        <StatCard
          label="Potential margin"
          value={money(margin)}
          icon={<TrendingUp className="h-[18px] w-[18px]" />}
          tone="green"
          loading={isLoading}
          hint={retail > 0 ? `${percent((margin / retail) * 100)} of retail value` : undefined}
        />
        <StatCard
          label="Units on hand"
          value={num(data?.totals.units ?? 0, { maximumFractionDigits: 0 })}
          icon={<Boxes className="h-[18px] w-[18px]" />}
          tone="violet"
          loading={isLoading}
          hint={`${data?.products.length ?? 0} products in stock`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <Card className="overflow-hidden xl:col-span-3">
          <CardHeader title="By branch" description="Inventory value held at each location" />
          <DataTable columns={branchColumns} rows={data?.branches} loading={isLoading} rowKey={(row) => row.id ?? row.name} />
        </Card>
        <Card className="xl:col-span-2">
          <CardHeader title="By category" description="Share of inventory value at cost" />
          <CardBody>
            <MeterList
              rows={(data?.categories ?? []).map((c) => ({
                id: c.id ?? "none",
                label: (
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 rounded-sm" style={{ background: c.color }} />
                    {c.name}
                  </span>
                ),
                sublabel: `${num(c.skus)} SKUs · ${qty(c.units)} units`,
                value: Number(c.cost_value),
                display: money(c.cost_value, { compact: true }),
              }))}
              emptyText={isLoading ? "Loading…" : "No stock on hand."}
            />
          </CardBody>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Products by value"
          description={`Top ${products.length} products ranked by inventory value at cost`}
          action={
            <ExportButton
              filename="inventory-valuation.csv"
              rows={(data?.products ?? []).map((p) => ({
                sku: p.sku,
                product: p.name,
                units: p.units,
                cost_value: Number(p.cost_value).toFixed(2),
                retail_value: Number(p.retail_value).toFixed(2),
              }))}
            />
          }
        />
        <DataTable columns={productColumns} rows={products} loading={isLoading} rowKey={(row) => row.id ?? row.name} dense />
      </Card>
    </div>
  );
}
