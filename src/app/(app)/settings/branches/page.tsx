"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Building2, Pencil, Plus, Store, Trash2, Warehouse } from "lucide-react";
import { http } from "@/lib/api";
import { money, num } from "@/lib/format";
import { useApiMutation, usePermissions, useTransientState } from "@/lib/hooks";
import type { Branch } from "@/lib/types";
import { useSession } from "@/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { Avatar, FilterBar, PageHeader } from "@/components/ui/misc";
import { ConfirmDialog } from "@/components/ui/overlay";
import { DataTable, type Column } from "@/components/ui/table";
import { BranchDrawer } from "@/components/settings/branch-drawer";
import { NoAccess } from "@/components/settings/shared";

const TYPE_ICON = { warehouse: Warehouse, store: Store, office: Building2 };

export default function BranchesPage() {
  const { manageCompanies } = usePermissions();
  const { companies, refresh } = useSession();
  const [companyId, setCompanyId] = useState<number | "">("");
  const [editing, setEditing] = useTransientState<Branch | "new" | null>(null);
  const [deleting, setDeleting] = useTransientState<Branch | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "branches", companyId],
    queryFn: () => http.get<Branch[]>("branches", { company_id: companyId }),
    enabled: manageCompanies,
  });

  const remove = useApiMutation((branch: Branch) => http.delete(`branches/${branch.id}`), {
    invalidate: [["admin", "branches"], ["admin", "companies"]],
    success: "Branch deleted",
    onSuccess: () => {
      setDeleting(null);
      void refresh();
    },
  });

  if (!manageCompanies) {
    return (
      <div>
        <PageHeader title="Branches" breadcrumbs={[{ label: "Administration" }, { label: "Branches" }]} />
        <NoAccess what="branches" />
      </div>
    );
  }

  const totalValue = (data ?? []).reduce((sum, b) => sum + Number(b.stock_value ?? 0), 0);

  const columns: Column<Branch>[] = [
    {
      key: "name",
      header: "Branch",
      cell: (b) => {
        const Icon = TYPE_ICON[b.type] ?? Store;
        return (
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
              <Icon className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{b.name}</span>
              <span className="block font-mono text-[11px] text-muted">{b.code}</span>
            </span>
          </div>
        );
      },
    },
    {
      key: "company",
      header: "Company",
      cell: (b) =>
        b.company && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-2 py-0.5 text-xs font-medium">
            <span className="h-2 w-2 rounded-full" style={{ background: b.company.color }} />
            {b.company.name}
          </span>
        ),
    },
    { key: "type", header: "Type", cell: (b) => <span className="text-sm text-ink-2 capitalize">{b.type}</span> },
    { key: "city", header: "City", cell: (b) => <span className="text-ink-2">{b.city ?? "—"}</span> },
    {
      key: "manager",
      header: "Manager",
      cell: (b) =>
        b.manager ? (
          <span className="flex items-center gap-2">
            <Avatar name={b.manager.name} size="sm" />
            <span className="text-sm">{b.manager.name}</span>
          </span>
        ) : (
          <span className="text-xs text-muted">Unassigned</span>
        ),
    },
    { key: "users", header: "Users", align: "right", cell: (b) => <span className="tabular">{num(b.users_count ?? 0)}</span> },
    { key: "skus", header: "SKUs", align: "right", cell: (b) => <span className="tabular">{num(b.sku_count ?? 0)}</span> },
    { key: "value", header: "Stock value", align: "right", cell: (b) => <span className="tabular font-semibold">{money(b.stock_value ?? 0)}</span> },
    {
      key: "status",
      header: "Status",
      cell: (b) =>
        b.is_active ? (
          <Badge tone="green" dot>
            Active
          </Badge>
        ) : (
          <Badge tone="slate" dot>
            Inactive
          </Badge>
        ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (b) => (
        <div className="flex justify-end gap-1 opacity-70 transition group-hover:opacity-100">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setEditing(b);
            }}
            className="rounded-lg p-1.5 text-muted hover:bg-surface-3 hover:text-ink"
            aria-label={`Edit ${b.name}`}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              remove.reset();
              setDeleting(b);
            }}
            className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-600"
            aria-label={`Delete ${b.name}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Branches"
        description="Warehouses, stores and offices where stock is held."
        breadcrumbs={[{ label: "Administration" }, { label: "Branches" }]}
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>
            New branch
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <FilterBar>
          <div className="w-full lg:w-64">
            <Select value={companyId} onChange={(e) => setCompanyId(e.target.value ? Number(e.target.value) : "")} aria-label="Filter by company">
              <option value="">All companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex-1" />
          <p className="text-sm text-muted">
            <span className="font-semibold text-ink">{data?.length ?? 0}</span> branches ·{" "}
            <span className="font-semibold text-ink">{money(totalValue, { compact: true })}</span> in stock
          </p>
        </FilterBar>
        <DataTable columns={columns} rows={data} loading={isLoading} rowKey={(b) => b.id} onRowClick={(b) => setEditing(b)} />
      </Card>

      {editing && (
        <BranchDrawer
          branch={editing === "new" ? null : editing}
          defaultCompanyId={companyId === "" ? undefined : companyId}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        loading={remove.isPending}
        title="Delete branch?"
        confirmLabel="Delete branch"
        message={
          <div className="space-y-2">
            <p>
              <span className="font-semibold text-ink">{deleting?.name}</span> will be removed permanently. Branches with stock history can’t be deleted — deactivate them instead.
            </p>
            {remove.error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">{remove.error.message}</p>}
          </div>
        }
      />
    </div>
  );
}
