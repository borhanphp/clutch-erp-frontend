"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertOctagon, AlertTriangle, ClipboardList, PackageX, Wallet } from "lucide-react";
import { http } from "@/lib/api";
import { money, qty } from "@/lib/format";
import { useScopedQuery } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, ProgressBar, StatCard, Tabs } from "@/components/ui/misc";
import { DataTable, type Column } from "@/components/ui/table";
import { ExportButton } from "./shared";

type Severity = "out" | "critical" | "low";

interface ReorderRow {
  product_id: number;
  name: string;
  sku: string;
  branch_id: number;
  branch_name: string;
  quantity: number;
  reorder_level: number;
  suggested_quantity: number;
  estimated_cost: number;
  severity: Severity;
}

const SEVERITY: Record<Severity, { label: string; tone: "red" | "amber" | "slate" }> = {
  out: { label: "Out of stock", tone: "red" },
  critical: { label: "Critical", tone: "amber" },
  low: { label: "Low", tone: "slate" },
};

export function ReorderReport() {
  const [filter, setFilter] = useState<"all" | Severity>("all");
  const { data, isLoading } = useScopedQuery(["reports", "low-stock"], () => http.get<ReorderRow[]>("reports/low-stock"));

  const counts = useMemo(() => {
    const rows = data ?? [];
    return {
      out: rows.filter((r) => r.severity === "out").length,
      critical: rows.filter((r) => r.severity === "critical").length,
      low: rows.filter((r) => r.severity === "low").length,
    };
  }, [data]);

  const rows = useMemo(() => (data ?? []).filter((r) => filter === "all" || r.severity === filter), [data, filter]);
  const totalCost = rows.reduce((sum, r) => sum + Number(r.estimated_cost), 0);
  const allCost = (data ?? []).reduce((sum, r) => sum + Number(r.estimated_cost), 0);

  const columns: Column<ReorderRow>[] = [
    {
      key: "product",
      header: "Product",
      cell: (row) => (
        <Link href={`/catalog/products/${row.product_id}`} className="group block">
          <span className="block font-medium group-hover:text-brand">{row.name}</span>
          <span className="block font-mono text-[11px] text-muted">{row.sku}</span>
        </Link>
      ),
    },
    { key: "branch", header: "Branch", cell: (row) => <span className="text-ink-2">{row.branch_name}</span> },
    {
      key: "on_hand",
      header: "On hand",
      align: "right",
      cell: (row) => (
        <div className="ml-auto w-28">
          <p className={cn("tabular text-right font-semibold", row.quantity <= 0 ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400")}>
            {qty(row.quantity)}
          </p>
          <ProgressBar className="mt-1" value={row.quantity} max={row.reorder_level} tone={row.quantity <= 0 ? "red" : "amber"} />
        </div>
      ),
    },
    { key: "reorder", header: "Reorder level", align: "right", cell: (row) => <span className="tabular text-muted">{qty(row.reorder_level)}</span> },
    { key: "suggested", header: "Suggested qty", align: "right", cell: (row) => <span className="tabular font-semibold">{qty(row.suggested_quantity)}</span> },
    { key: "cost", header: "Est. cost", align: "right", cell: (row) => <span className="tabular">{money(row.estimated_cost)}</span> },
    {
      key: "severity",
      header: "Severity",
      align: "right",
      cell: (row) => (
        <Badge tone={SEVERITY[row.severity].tone} dot>
          {SEVERITY[row.severity].label}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Out of stock" value={counts.out} icon={<PackageX className="h-[18px] w-[18px]" />} tone="red" loading={isLoading} hint="Nothing left to sell" />
        <StatCard label="Critical" value={counts.critical} icon={<AlertOctagon className="h-[18px] w-[18px]" />} tone="amber" loading={isLoading} hint="At or below half the reorder level" />
        <StatCard label="Low" value={counts.low} icon={<AlertTriangle className="h-[18px] w-[18px]" />} tone="slate" loading={isLoading} hint="At or below the reorder level" />
        <StatCard label="Estimated reorder cost" value={money(allCost)} icon={<Wallet className="h-[18px] w-[18px]" />} tone="brand" loading={isLoading} hint="At last cost price" />
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Reorder list"
          description="Every branch and product at or under its reorder level, with a suggested order quantity"
          action={
            <>
              <ExportButton
                filename="reorder-report.csv"
                rows={rows.map((r) => ({
                  sku: r.sku,
                  product: r.name,
                  branch: r.branch_name,
                  on_hand: r.quantity,
                  reorder_level: r.reorder_level,
                  suggested_quantity: r.suggested_quantity,
                  estimated_cost: Number(r.estimated_cost).toFixed(2),
                  severity: SEVERITY[r.severity].label,
                }))}
              />
              <ButtonLink href="/purchasing/planner" size="sm" icon={<ClipboardList className="h-3.5 w-3.5" />}>
                Open reorder planner
              </ButtonLink>
            </>
          }
        />
        <div className="border-b border-line px-5 pb-3.5">
          <Tabs
            value={filter}
            onChange={setFilter}
            tabs={[
              { value: "all", label: "All", count: data?.length ?? 0 },
              { value: "out", label: "Out of stock", count: counts.out },
              { value: "critical", label: "Critical", count: counts.critical },
              { value: "low", label: "Low", count: counts.low },
            ]}
            className="w-fit"
          />
        </div>
        <DataTable
          columns={columns}
          rows={rows}
          loading={isLoading}
          rowKey={(row) => `${row.branch_id}-${row.product_id}`}
          empty={
            <EmptyState
              icon={<ClipboardList className="h-6 w-6" />}
              title="Nothing to reorder"
              description="Every product is above its reorder level in this scope."
            />
          }
          footer={
            rows.length > 0 && (
              <div className="flex items-center justify-between border-t border-line bg-surface-2/70 px-5 py-3 text-sm">
                <span className="text-muted">
                  {rows.length} line{rows.length === 1 ? "" : "s"}
                </span>
                <span>
                  <span className="text-muted">Estimated total </span>
                  <span className="tabular font-bold">{money(totalCost)}</span>
                </span>
              </div>
            )
          }
        />
      </Card>
    </div>
  );
}
