"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Plus } from "lucide-react";
import { http } from "@/lib/api";
import { date, money } from "@/lib/format";
import { useDebounced, useScopedQuery } from "@/lib/hooks";
import type { Paginated, PurchaseOrder } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SourceBadge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, FilterBar, PageHeader, SearchInput, Tabs } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { statusCounts } from "@/components/documents/parts";

type Status = "all" | "draft" | "ordered" | "partial" | "received" | "cancelled";

const TABS: { value: Status; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "ordered", label: "Ordered" },
  { value: "partial", label: "Partial" },
  { value: "received", label: "Received" },
  { value: "cancelled", label: "Cancelled" },
];

export default function PurchaseOrdersPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const { data, isLoading, isFetching } = useScopedQuery(["purchase-orders", "list", status, debounced, page], () =>
    http.get<Paginated<PurchaseOrder> & { counts: unknown }>("purchase-orders", {
      status: status === "all" ? undefined : status,
      search: debounced,
      page,
    }),
  );

  const counts = statusCounts(data?.counts);
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const today = new Date().toISOString().slice(0, 10);

  const columns: Column<PurchaseOrder>[] = [
    {
      key: "number",
      header: "Order",
      cell: (o) => (
        <div>
          <p className="flex items-center gap-2 font-mono text-[13px] font-semibold text-ink">
            {o.number}
            <SourceBadge source={o.source} />
          </p>
          {o.supplier_reference && <p className="text-[11px] text-muted">Ref {o.supplier_reference}</p>}
        </div>
      ),
    },
    { key: "supplier", header: "Supplier", cell: (o) => <span className="font-medium text-ink">{o.supplier?.name ?? "—"}</span> },
    {
      key: "branch",
      header: "Deliver to",
      cell: (o) => (
        <span className="text-ink-2">
          {o.branch?.name}
          <span className="ml-1.5 font-mono text-[11px] text-muted">{o.branch?.code}</span>
        </span>
      ),
    },
    { key: "order_date", header: "Ordered", cell: (o) => <span className="whitespace-nowrap text-ink-2">{date(o.order_date)}</span> },
    {
      key: "expected",
      header: "Expected",
      cell: (o) => {
        const overdue = !!o.expected_date && o.expected_date < today && ["ordered", "partial"].includes(o.status);
        return (
          <span className={cn("whitespace-nowrap", overdue ? "font-semibold text-red-600 dark:text-red-400" : "text-ink-2")}>
            {date(o.expected_date)}
            {overdue && <span className="ml-1 text-[11px]">· overdue</span>}
          </span>
        );
      },
    },
    { key: "items", header: "Lines", align: "right", cell: (o) => <span className="tabular text-ink-2">{o.items_count ?? "—"}</span> },
    { key: "total", header: "Total", align: "right", cell: (o) => <span className="tabular font-semibold text-ink">{money(o.total)}</span> },
    { key: "status", header: "Status", cell: (o) => <StatusBadge status={o.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Purchase orders"
        description="Raise orders with suppliers and receive goods into your branches."
        breadcrumbs={[{ label: "Purchasing" }, { label: "Purchase orders" }]}
        actions={
          <ButtonLink href="/purchasing/orders/new" icon={<Plus className="h-4 w-4" />}>
            New purchase order
          </ButtonLink>
        }
      />

      <Card>
        <FilterBar>
          <Tabs<Status>
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            tabs={TABS.map((tab) => ({ ...tab, count: tab.value === "all" ? total : (counts[tab.value] ?? 0) }))}
          />
          <div className="flex-1" />
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search number, supplier or reference…"
            className="w-full lg:w-80"
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading || isFetching}
          rowKey={(o) => o.id}
          onRowClick={(o) => router.push(`/purchasing/orders/${o.id}`)}
          empty={
            total === 0 && !debounced ? (
              <EmptyState
                icon={<ClipboardList className="h-6 w-6" />}
                title="No purchase orders yet"
                description="Create your first purchase order to start receiving stock from suppliers."
                action={
                  <ButtonLink href="/purchasing/orders/new" icon={<Plus className="h-4 w-4" />}>
                    New purchase order
                  </ButtonLink>
                }
              />
            ) : undefined
          }
          footer={<Pagination page={data} onChange={setPage} />}
        />
      </Card>
    </div>
  );
}
