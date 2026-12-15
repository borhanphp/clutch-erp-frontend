"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Boxes, Download, PackageX, Wallet } from "lucide-react";
import { http } from "@/lib/api";
import { downloadCsv, money, num, qty } from "@/lib/format";
import { useDebounced, useScopedQuery } from "@/lib/hooks";
import type { Category, Paginated, Product, StockSummary } from "@/lib/types";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StockBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { FilterBar, PageHeader, SearchInput, StatCard, Tabs } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { CategoryChip, ProductCell, useBranchLookup } from "@/components/inventory/bits";

type StockPage = Paginated<Product> & { summary: StockSummary };
type StockFilter = "" | "in" | "low" | "out";

const SORTS = [
  { value: "name:asc", label: "Name (A–Z)" },
  { value: "on_hand:asc", label: "On hand (low → high)" },
  { value: "on_hand:desc", label: "On hand (high → low)" },
  { value: "stock_value:desc", label: "Stock value (high → low)" },
  { value: "sku:asc", label: "SKU" },
];

export default function StockPage() {
  const { branch } = useSession();
  const branches = useBranchLookup();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [stock, setStock] = useState<StockFilter>("");
  const [sortValue, setSortValue] = useState("name:asc");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const [sort, direction] = sortValue.split(":");

  const categories = useScopedQuery(["categories"], () => http.get<Category[]>("categories"));
  const { data, isLoading, isFetching } = useScopedQuery(["stock", { debounced, categoryId, stock, sortValue, page }], () =>
    http.get<StockPage>("stock", { search: debounced, category_id: categoryId, stock, sort, direction, page, per_page: 25 }),
  );
  const summary = data?.summary;

  const columns: Column<Product>[] = [
    {
      key: "product",
      header: "Product",
      cell: (p) => (
        <Link href={`/catalog/products/${p.id}`} className="block hover:text-brand">
          <ProductCell name={p.name} sku={p.sku} />
        </Link>
      ),
    },
    { key: "category", header: "Category", cell: (p) => <CategoryChip category={p.category} /> },
    {
      key: "on_hand",
      header: "On hand",
      cell: (p) => (
        <div>
          <span className="tabular font-semibold">{qty(p.on_hand, p.unit?.short_name)}</span>
          {!branch && (p.branches?.length ?? 0) > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {p.branches!.map((b) => (
                <span key={b.branch_id} className="rounded bg-surface-3/70 px-1.5 py-px text-[10.5px] font-medium text-muted" title={branches.get(b.branch_id)?.name}>
                  {branches.get(b.branch_id)?.code ?? `#${b.branch_id}`} <span className="tabular text-ink-2">{qty(b.quantity)}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      ),
    },
    { key: "reorder", header: "Reorder at", align: "right", cell: (p) => <span className="tabular text-muted">{qty(p.reorder_level)}</span> },
    {
      key: "avg",
      header: "Avg cost",
      align: "right",
      cell: (p) => <span className="tabular">{p.on_hand && p.on_hand > 0 ? money((p.stock_value ?? 0) / p.on_hand) : money(p.cost_price)}</span>,
    },
    { key: "value", header: "Stock value", align: "right", cell: (p) => <span className="tabular font-semibold">{money(p.stock_value)}</span> },
    { key: "status", header: "Status", align: "right", cell: (p) => <StockBadge onHand={p.on_hand ?? 0} reorderLevel={p.reorder_level} /> },
  ];

  const exportCsv = () =>
    downloadCsv(
      `stock-levels-page-${page}.csv`,
      (data?.data ?? []).map((p) => ({
        sku: p.sku,
        name: p.name,
        category: p.category?.name ?? "",
        on_hand: p.on_hand,
        unit: p.unit?.short_name ?? "",
        reorder_level: p.reorder_level,
        avg_cost: p.on_hand ? ((p.stock_value ?? 0) / p.on_hand).toFixed(4) : "",
        stock_value: p.stock_value,
      })),
    );

  return (
    <div>
      <PageHeader
        title="Stock levels"
        description={branch ? `On-hand inventory at ${branch.name}` : "On-hand inventory across all branches in scope"}
        actions={
          <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={exportCsv} disabled={!data?.data.length}>
            Export CSV
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Stock value" value={money(summary?.total_value)} icon={<Wallet className="h-[18px] w-[18px]" />} tone="brand" hint="At weighted-average cost" loading={!summary} />
        <StatCard
          label="Units on hand"
          value={num(summary?.total_units, { maximumFractionDigits: 0 })}
          icon={<Boxes className="h-[18px] w-[18px]" />}
          tone="blue"
          hint={summary ? `${summary.products} active products` : undefined}
          loading={!summary}
        />
        <StatCard label="Low stock" value={summary?.low_stock ?? 0} icon={<AlertTriangle className="h-[18px] w-[18px]" />} tone="amber" hint="At or below reorder level" loading={!summary} />
        <StatCard label="Out of stock" value={summary?.out_of_stock ?? 0} icon={<PackageX className="h-[18px] w-[18px]" />} tone="red" hint="Nothing on hand" loading={!summary} />
      </div>

      <Card>
        <FilterBar>
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search name, SKU or barcode…"
            className="lg:w-72"
          />
          <Select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="lg:w-48"
          >
            <option value="">All categories</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Tabs<StockFilter>
            value={stock}
            onChange={(value) => {
              setStock(value);
              setPage(1);
            }}
            tabs={[
              { value: "", label: "All" },
              { value: "in", label: "In stock" },
              { value: "low", label: "Low", count: summary?.low_stock },
              { value: "out", label: "Out", count: summary?.out_of_stock },
            ]}
          />
          <div className="flex-1" />
          <Select value={sortValue} onChange={(e) => setSortValue(e.target.value)} className="lg:w-56">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                Sort: {s.label}
              </option>
            ))}
          </Select>
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading || isFetching}
          rowKey={(p) => p.id}
          footer={<Pagination page={data} onChange={setPage} />}
        />
      </Card>
    </div>
  );
}
