"use client";

import { useState } from "react";
import { DollarSign, Percent, Receipt, ShoppingBag, TrendingUp } from "lucide-react";
import { http } from "@/lib/api";
import { money, num, percent, qty } from "@/lib/format";
import { useScopedQuery } from "@/lib/hooks";
import { Card, CardHeader } from "@/components/ui/card";
import { StatCard } from "@/components/ui/misc";
import { DataTable, type Column } from "@/components/ui/table";
import { DateRangePicker, ExportButton, lastDays, MarginBar, rangeLabel, type DateRange } from "./shared";

interface ProductSales {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  revenue: number;
  cost: number;
}

interface CustomerSales {
  id: number | null;
  name: string;
  orders: number;
  revenue: number;
  cost: number;
}

interface SalesPayload {
  from: string;
  to: string;
  by_product: ProductSales[];
  by_customer: CustomerSales[];
  totals: { revenue: number; cost: number; profit: number; margin: number | null; orders: number };
}

export function SalesReport() {
  const [range, setRange] = useState<DateRange>(() => lastDays(30));
  const { data, isLoading } = useScopedQuery(["reports", "sales", range.from, range.to], () =>
    http.get<SalesPayload>("reports/sales", { date_from: range.from, date_to: range.to }),
  );
  const t = data?.totals;

  const productColumns: Column<ProductSales>[] = [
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
    { key: "qty", header: "Qty sold", align: "right", cell: (row) => <span className="tabular">{qty(row.quantity)}</span> },
    { key: "revenue", header: "Revenue", align: "right", cell: (row) => <span className="tabular font-semibold">{money(row.revenue)}</span> },
    { key: "cost", header: "Cost", align: "right", cell: (row) => <span className="tabular text-muted">{money(row.cost)}</span> },
    { key: "profit", header: "Profit", align: "right", cell: (row) => <span className="tabular">{money(Number(row.revenue) - Number(row.cost))}</span> },
    { key: "margin", header: "Margin", align: "right", cell: (row) => <MarginBar revenue={Number(row.revenue)} cost={Number(row.cost)} /> },
  ];

  const customerColumns: Column<CustomerSales>[] = [
    { key: "customer", header: "Customer", cell: (row) => <span className="font-medium">{row.name}</span> },
    { key: "orders", header: "Orders", align: "right", cell: (row) => <span className="tabular">{num(row.orders)}</span> },
    { key: "revenue", header: "Revenue", align: "right", cell: (row) => <span className="tabular font-semibold">{money(row.revenue)}</span> },
    { key: "profit", header: "Profit", align: "right", cell: (row) => <span className="tabular">{money(Number(row.revenue) - Number(row.cost))}</span> },
    { key: "margin", header: "Margin", align: "right", cell: (row) => <MarginBar revenue={Number(row.revenue)} cost={Number(row.cost)} /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Fulfilled sales, <span className="font-medium text-ink">{rangeLabel(range)}</span>
        </p>
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Revenue" value={money(t?.revenue)} icon={<DollarSign className="h-[18px] w-[18px]" />} tone="brand" loading={isLoading} hint="Net of discounts, ex tax" />
        <StatCard label="Cost of goods" value={money(t?.cost)} icon={<Receipt className="h-[18px] w-[18px]" />} tone="slate" loading={isLoading} hint="At average cost when shipped" />
        <StatCard label="Gross profit" value={money(t?.profit)} icon={<TrendingUp className="h-[18px] w-[18px]" />} tone="green" loading={isLoading} />
        <StatCard label="Gross margin" value={percent(t?.margin ?? null)} icon={<Percent className="h-[18px] w-[18px]" />} tone="violet" loading={isLoading} />
        <StatCard label="Orders" value={num(t?.orders ?? 0)} icon={<ShoppingBag className="h-[18px] w-[18px]" />} tone="blue" loading={isLoading} hint={t && t.orders > 0 ? `${money(t.revenue / t.orders)} average` : undefined} />
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="By product"
          description="Ranked by revenue"
          action={
            <ExportButton
              filename={`sales-by-product-${range.from}-${range.to}.csv`}
              rows={(data?.by_product ?? []).map((p) => ({
                sku: p.sku,
                product: p.name,
                quantity: p.quantity,
                revenue: Number(p.revenue).toFixed(2),
                cost: Number(p.cost).toFixed(2),
                profit: (Number(p.revenue) - Number(p.cost)).toFixed(2),
              }))}
            />
          }
        />
        <DataTable columns={productColumns} rows={data?.by_product} loading={isLoading} rowKey={(row) => row.id} dense />
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title="By customer"
          description="Walk-in sales are grouped together"
          action={
            <ExportButton
              filename={`sales-by-customer-${range.from}-${range.to}.csv`}
              rows={(data?.by_customer ?? []).map((c) => ({
                customer: c.name,
                orders: c.orders,
                revenue: Number(c.revenue).toFixed(2),
                cost: Number(c.cost).toFixed(2),
                profit: (Number(c.revenue) - Number(c.cost)).toFixed(2),
              }))}
            />
          }
        />
        <DataTable columns={customerColumns} rows={data?.by_customer} loading={isLoading} rowKey={(row) => row.id ?? "walk-in"} dense />
      </Card>
    </div>
  );
}
