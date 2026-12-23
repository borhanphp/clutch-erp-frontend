"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus, Printer, Upload } from "lucide-react";
import { http } from "@/lib/api";
import { money, percent, qty } from "@/lib/format";
import { useDebounced, usePermissions, useScopedQuery, useTransientState } from "@/lib/hooks";
import type { Category, Paginated, Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, StockBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { EmptyState, FilterBar, PageHeader, SearchInput } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { CategoryChip, ProductCell } from "@/components/inventory/bits";
import { ProductImport } from "@/components/catalog/product-import";

export default function ProductsPage() {
  const router = useRouter();
  const permissions = usePermissions();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("active");
  const [stock, setStock] = useState("");
  const [online, setOnline] = useState("");
  const [page, setPage] = useState(1);
  const [importing, setImporting] = useTransientState(false);
  const debounced = useDebounced(search);

  const categories = useScopedQuery(["categories"], () => http.get<Category[]>("categories"));
  const { data, isLoading, isFetching } = useScopedQuery(["products", "list", { debounced, categoryId, status, stock, online, page }], () =>
    http.get<Paginated<Product>>("products", {
      search: debounced,
      category_id: categoryId,
      status,
      stock,
      online,
      page,
    }),
  );

  const resetPage =
    <T,>(setter: (v: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  const columns: Column<Product>[] = [
    {
      key: "product",
      header: "Product",
      cell: (p) => (
        <span className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: p.category?.color ?? "#94a3b8" }}>
            <Package className="h-4 w-4" />
          </span>
          <ProductCell name={p.name} sku={p.sku} />
        </span>
      ),
    },
    {
      key: "category",
      header: "Category",
      cell: (p) => <CategoryChip category={p.category} />,
    },
    {
      key: "unit",
      header: "Unit",
      cell: (p) => <span className="text-ink-2">{p.unit?.short_name ?? "—"}</span>,
    },
    {
      key: "cost",
      header: "Cost",
      align: "right",
      cell: (p) => <span className="tabular text-ink-2">{money(p.cost_price)}</span>,
    },
    {
      key: "price",
      header: "Price",
      align: "right",
      cell: (p) => <span className="tabular font-semibold">{money(p.sell_price)}</span>,
    },
    {
      key: "margin",
      header: "Margin",
      align: "right",
      cell: (p) => {
        const margin = p.sell_price > 0 ? ((p.sell_price - p.cost_price) / p.sell_price) * 100 : null;
        return (
          <span
            className={cn(
              "tabular font-medium",
              margin !== null && margin < 15 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400",
            )}
          >
            {percent(margin)}
          </span>
        );
      },
    },
    {
      key: "on_hand",
      header: "On hand",
      align: "right",
      cell: (p) => <span className="tabular font-semibold">{qty(p.on_hand, p.unit?.short_name)}</span>,
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      cell: (p) => (p.is_active ? <StockBadge onHand={p.on_hand ?? 0} reorderLevel={p.reorder_level} /> : <Badge tone="slate">Inactive</Badge>),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Products"
        description="The company catalog. Stock figures follow the selected branch scope."
        actions={
          <>
            <ButtonLink href="/catalog/labels" variant="secondary" icon={<Printer className="h-4 w-4" />}>
              Print labels
            </ButtonLink>
            {permissions.manageInventory && (
              <>
                <Button variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => setImporting(true)}>
                  Import
                </Button>
                <ButtonLink href="/catalog/products/new" icon={<Plus className="h-4 w-4" />}>
                  Add product
                </ButtonLink>
              </>
            )}
          </>
        }
      />
      <Card>
        <FilterBar>
          <SearchInput value={search} onChange={resetPage(setSearch)} placeholder="Search name, SKU or barcode…" className="lg:w-80" />
          <Select value={categoryId} onChange={(e) => resetPage(setCategoryId)(e.target.value)} className="lg:w-48">
            <option value="">All categories</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select value={stock} onChange={(e) => resetPage(setStock)(e.target.value)} className="lg:w-40">
            <option value="">Any stock</option>
            <option value="in">In stock</option>
            <option value="low">Low stock</option>
            <option value="out">Out of stock</option>
          </Select>
          <Select value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} className="lg:w-36">
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
          <Select value={online} onChange={(e) => resetPage(setOnline)(e.target.value)} className="lg:w-40" aria-label="Website">
            <option value="">Website: any</option>
            <option value="1">On website</option>
            <option value="0">Not on website</option>
          </Select>
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading || isFetching}
          rowKey={(p) => p.id}
          onRowClick={(p) => router.push(`/catalog/products/${p.id}`)}
          empty={
            <EmptyState
              icon={<Package className="h-6 w-6" />}
              title="No products found"
              description={
                debounced || categoryId || stock || online
                  ? "Try a different search or filter."
                  : "Add your first product, or import your whole list from a spreadsheet."
              }
              action={
                !debounced && !categoryId && !stock && !online && permissions.manageInventory ? (
                  <Button variant="secondary" icon={<Upload className="h-4 w-4" />} onClick={() => setImporting(true)}>
                    Import products
                  </Button>
                ) : undefined
              }
            />
          }
          footer={<Pagination page={data} onChange={setPage} />}
        />
      </Card>
      {permissions.manageInventory && <ProductImport open={importing} onClose={() => setImporting(false)} />}
    </div>
  );
}
