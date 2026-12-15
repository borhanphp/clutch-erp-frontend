"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus } from "lucide-react";
import { http } from "@/lib/api";
import { date, qty } from "@/lib/format";
import { useDebounced, useScopedQuery } from "@/lib/hooks";
import type { Paginated, StockTransfer, StatusCounts } from "@/lib/types";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { FilterBar, PageHeader, SearchInput, Tabs } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";

type Status = "" | "draft" | "in_transit" | "received" | "cancelled";

export default function TransfersPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("");
  const [direction, setDirection] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const { data, isLoading, isFetching } = useScopedQuery(["transfers", { status, direction, debounced, page }], () =>
    http.get<Paginated<StockTransfer> & StatusCounts>("transfers", { status, direction, search: debounced, page }),
  );
  const counts = data?.counts ?? {};
  const total = Object.values(counts).reduce((sum, n) => sum + Number(n), 0);

  const columns: Column<StockTransfer>[] = [
    { key: "number", header: "Transfer", cell: (t) => <span className="font-mono text-[13px] font-semibold text-ink">{t.number}</span> },
    {
      key: "route",
      header: "Route",
      cell: (t) => (
        <span className="flex items-center gap-2 text-sm whitespace-nowrap">
          <span className="font-medium">{t.from_branch?.name}</span>
          <ArrowRight className="h-3.5 w-3.5 text-muted" />
          <span className="font-medium">{t.to_branch?.name}</span>
        </span>
      ),
    },
    { key: "date", header: "Date", cell: (t) => <span className="whitespace-nowrap text-ink-2">{date(t.transfer_date)}</span> },
    { key: "items", header: "Lines", align: "right", cell: (t) => <span className="tabular">{t.items_count}</span> },
    { key: "qty", header: "Units", align: "right", cell: (t) => <span className="tabular font-semibold">{qty(Number(t.items_sum_quantity ?? 0))}</span> },
    { key: "by", header: "Created by", cell: (t) => <span className="text-sm text-ink-2">{t.creator?.name ?? "—"}</span> },
    { key: "status", header: "Status", align: "right", cell: (t) => <StatusBadge status={t.status} /> },
  ];

  return (
    <div>
      <PageHeader
        title="Stock transfers"
        description="Move stock between branches of the same company."
        actions={
          <ButtonLink href="/inventory/transfers/new" icon={<Plus className="h-4 w-4" />}>
            New transfer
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
            tabs={[
              { value: "", label: "All", count: total },
              { value: "draft", label: "Draft", count: counts.draft ?? 0 },
              { value: "in_transit", label: "In transit", count: counts.in_transit ?? 0 },
              { value: "received", label: "Received", count: counts.received ?? 0 },
              { value: "cancelled", label: "Cancelled", count: counts.cancelled ?? 0 },
            ]}
          />
          <div className="flex-1" />
          <Select
            value={direction}
            onChange={(e) => {
              setDirection(e.target.value);
              setPage(1);
            }}
            className="lg:w-44"
          >
            <option value="">All directions</option>
            <option value="outgoing">Outgoing</option>
            <option value="incoming">Incoming</option>
          </Select>
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search number…"
            className="lg:w-56"
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading || isFetching}
          rowKey={(t) => t.id}
          onRowClick={(t) => router.push(`/inventory/transfers/${t.id}`)}
          footer={<Pagination page={data} onChange={setPage} />}
        />
      </Card>
    </div>
  );
}
