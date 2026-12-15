"use client";

import { useState } from "react";
import Link from "next/link";
import { http } from "@/lib/api";
import { dateTime, money, qty } from "@/lib/format";
import { useDebounced, useScopedQuery } from "@/lib/hooks";
import type { Paginated, StockMovement } from "@/lib/types";
import { cn, MOVEMENT_STYLES } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Card } from "@/components/ui/card";
import { MovementBadge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { FilterBar, PageHeader, SearchInput } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { ProductCell, SignedQty } from "@/components/inventory/bits";

/** Link from a ledger entry to the document that caused it. */
function referenceHref(m: StockMovement): string | null {
  if (!m.reference_id) return null;
  switch (m.reference_type) {
    case "purchase_order":
      return `/purchasing/orders/${m.reference_id}`;
    case "sales_order":
      return `/sales/orders/${m.reference_id}`;
    case "stock_transfer":
      return `/inventory/transfers/${m.reference_id}`;
    default:
      return null;
  }
}

export default function MovementsPage() {
  const { branch } = useSession();
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const { data, isLoading, isFetching } = useScopedQuery(["movements", { type, debounced, dateFrom, dateTo, page }], () =>
    http.get<Paginated<StockMovement>>("movements", { type, search: debounced, date_from: dateFrom, date_to: dateTo, page, per_page: 25 }),
  );

  const columns: Column<StockMovement>[] = [
    {
      key: "date",
      header: "Date",
      cell: (m) => <span className="text-xs whitespace-nowrap text-ink-2">{dateTime(m.created_at)}</span>,
    },
    {
      key: "product",
      header: "Product",
      cell: (m) => (
        <Link href={`/catalog/products/${m.product_id}`} className="block max-w-[240px] hover:text-brand">
          <ProductCell name={m.product?.name} sku={m.product?.sku} />
        </Link>
      ),
    },
    { key: "branch", header: "Branch", cell: (m) => <span className="text-sm whitespace-nowrap">{m.branch?.name}</span> },
    { key: "type", header: "Type", cell: (m) => <MovementBadge type={m.type} /> },
    { key: "qty", header: "Qty", align: "right", cell: (m) => <SignedQty value={m.quantity} /> },
    { key: "cost", header: "Unit cost", align: "right", cell: (m) => <span className="tabular text-ink-2">{money(m.unit_cost)}</span> },
    {
      key: "value",
      header: "Value",
      align: "right",
      cell: (m) => (
        <span className={cn("tabular font-medium", m.quantity < 0 ? "text-red-600 dark:text-red-400" : "text-ink")}>{money(m.quantity * m.unit_cost)}</span>
      ),
    },
    { key: "balance", header: "Balance", align: "right", cell: (m) => <span className="tabular font-semibold">{qty(m.balance_after)}</span> },
    {
      key: "ref",
      header: "Reference",
      cell: (m) => {
        const href = referenceHref(m);
        const text = <span className="font-mono text-xs">{m.reference_number ?? "—"}</span>;
        return href ? (
          <Link href={href} className="text-brand hover:underline">
            {text}
          </Link>
        ) : (
          text
        );
      },
    },
    {
      key: "user",
      header: "By / note",
      cell: (m) => (
        <span className="block max-w-[200px]">
          <span className="block truncate text-sm">{m.user?.name ?? "System"}</span>
          {m.note && <span className="block truncate text-xs text-muted">{m.note}</span>}
        </span>
      ),
    },
  ];

  const typeChips = [{ value: "", label: "All types" }, ...Object.entries(MOVEMENT_STYLES).map(([value, style]) => ({ value, label: style.label }))];

  return (
    <div>
      <PageHeader
        title="Stock movements"
        description={`Immutable ledger of every stock change${branch ? ` at ${branch.name}` : " across branches in scope"}.`}
      />

      <Card>
        <div className="flex flex-wrap gap-1.5 border-b border-line px-5 py-3.5">
          {typeChips.map((chip) => (
            <button
              key={chip.value}
              type="button"
              onClick={() => {
                setType(chip.value);
                setPage(1);
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-semibold transition",
                type === chip.value ? "border-transparent bg-brand text-on-brand" : "border-line bg-surface text-ink-2 hover:border-line-strong",
              )}
            >
              {chip.label}
            </button>
          ))}
        </div>
        <FilterBar>
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search reference, product or SKU…"
            className="lg:w-80"
          />
          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              aria-label="From date"
              className="w-40"
            />
            <span className="text-xs text-muted">to</span>
            <Input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              aria-label="To date"
              className="w-40"
            />
          </div>
          {(dateFrom || dateTo || type || search) && (
            <button
              type="button"
              onClick={() => {
                setType("");
                setSearch("");
                setDateFrom("");
                setDateTo("");
                setPage(1);
              }}
              className="text-xs font-semibold text-brand hover:underline"
            >
              Clear filters
            </button>
          )}
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading || isFetching}
          rowKey={(m) => m.id}
          dense
          footer={<Pagination page={data} onChange={setPage} />}
        />
      </Card>
    </div>
  );
}
