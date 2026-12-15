"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { http } from "@/lib/api";
import { date, money } from "@/lib/format";
import { useDebounced, usePermissions, useScopedQuery, useTransientState } from "@/lib/hooks";
import type { Paginated, StockAdjustment } from "@/lib/types";
import { ADJUSTMENT_REASONS, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { FilterBar, PageHeader, SearchInput } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { AdjustmentDetailDrawer, NewAdjustmentDrawer, reasonLabel } from "@/components/inventory/adjustment-drawers";

export default function AdjustmentsPage() {
  const permissions = usePermissions();
  const [reason, setReason] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useTransientState(false);
  const [viewing, setViewing] = useTransientState<number | null>(null);
  const debounced = useDebounced(search);

  const { data, isLoading, isFetching } = useScopedQuery(["adjustments", { reason, debounced, page }], () =>
    http.get<Paginated<StockAdjustment>>("adjustments", { reason, search: debounced, page }),
  );

  const columns: Column<StockAdjustment>[] = [
    { key: "number", header: "Adjustment", cell: (a) => <span className="font-mono text-[13px] font-semibold">{a.number}</span> },
    { key: "date", header: "Date", cell: (a) => <span className="whitespace-nowrap text-ink-2">{date(a.adjustment_date)}</span> },
    { key: "branch", header: "Branch", cell: (a) => <span className="text-sm">{a.branch?.name}</span> },
    {
      key: "reason",
      header: "Reason",
      cell: (a) => <Badge tone={a.reason === "found" ? "green" : a.reason === "count" ? "blue" : "amber"}>{reasonLabel(a.reason)}</Badge>,
    },
    { key: "items", header: "Lines", align: "right", cell: (a) => <span className="tabular">{a.items_count}</span> },
    {
      key: "value",
      header: "Value change",
      align: "right",
      cell: (a) => (
        <span className={cn("tabular font-semibold", a.value_change < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400")}>
          {a.value_change > 0 ? "+" : ""}
          {money(a.value_change)}
        </span>
      ),
    },
    {
      key: "by",
      header: "Posted by",
      cell: (a) => (
        <span className="block max-w-[220px]">
          <span className="block text-sm">{a.creator?.name ?? "—"}</span>
          {a.notes && <span className="block truncate text-xs text-muted">{a.notes}</span>}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Stock adjustments"
        description="Write-offs, count corrections and found stock, posted straight to the ledger."
        actions={
          permissions.manageInventory && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setCreating(true)}>
              New adjustment
            </Button>
          )
        }
      />
      <Card>
        <FilterBar>
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search number…"
            className="lg:w-64"
          />
          <Select
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              setPage(1);
            }}
            className="lg:w-48"
          >
            <option value="">All reasons</option>
            {ADJUSTMENT_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </Select>
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading || isFetching}
          rowKey={(a) => a.id}
          onRowClick={(a) => setViewing(a.id)}
          footer={<Pagination page={data} onChange={setPage} />}
        />
      </Card>

      {creating && <NewAdjustmentDrawer onClose={() => setCreating(false)} onCreated={(a) => setViewing(a.id)} />}
      {viewing !== null && <AdjustmentDetailDrawer adjustmentId={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
