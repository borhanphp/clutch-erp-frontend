"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Pencil, Trash2, UserPlus } from "lucide-react";
import { http } from "@/lib/api";
import { ago } from "@/lib/format";
import { useApiMutation, useDebounced, usePermissions, useTransientState } from "@/lib/hooks";
import type { ManagedUser, Paginated } from "@/lib/types";
import { ROLE_LABELS } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { Avatar, FilterBar, PageHeader, SearchInput } from "@/components/ui/misc";
import { ConfirmDialog } from "@/components/ui/overlay";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { UserDrawer } from "@/components/settings/user-drawer";
import { NoAccess, ROLE_TONES } from "@/components/settings/shared";

export default function UsersPage() {
  const { manageCompanies } = usePermissions();
  const { user: actor } = useSession();
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounced(search);
  const [editing, setEditing] = useTransientState<ManagedUser | "new" | null>(null);
  const [deleting, setDeleting] = useTransientState<ManagedUser | null>(null);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["admin", "users", { search: debouncedSearch, role, page }],
    queryFn: () => http.get<Paginated<ManagedUser>>("users", { search: debouncedSearch, role, page, per_page: 15 }),
    placeholderData: keepPreviousData,
    enabled: manageCompanies,
  });

  const remove = useApiMutation((user: ManagedUser) => http.delete(`users/${user.id}`), {
    invalidate: [["admin", "users"]],
    success: "User deleted",
    onSuccess: () => setDeleting(null),
  });

  if (!manageCompanies) {
    return (
      <div>
        <PageHeader title="Users" breadcrumbs={[{ label: "Administration" }, { label: "Users" }]} />
        <NoAccess what="users" />
      </div>
    );
  }

  const columns: Column<ManagedUser>[] = [
    {
      key: "user",
      header: "User",
      cell: (u) => (
        <div className="flex items-center gap-3">
          <Avatar name={u.name} src={u.avatar_url} />
          <span className="min-w-0">
            <span className="block truncate font-semibold">
              {u.name}
              {u.id === actor.id && <span className="ml-1.5 text-xs font-medium text-muted">(you)</span>}
            </span>
            <span className="block truncate text-xs text-muted">{u.email}</span>
          </span>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      cell: (u) => (
        <div>
          <Badge tone={ROLE_TONES[u.role]}>{ROLE_LABELS[u.role]}</Badge>
          {u.job_title && <p className="mt-1 truncate text-xs text-muted">{u.job_title}</p>}
        </div>
      ),
    },
    { key: "access", header: "Access", cell: (u) => <AccessSummary user={u} /> },
    { key: "login", header: "Last sign-in", cell: (u) => <span className="text-sm text-ink-2">{u.last_login_at ? ago(u.last_login_at) : "Never"}</span> },
    {
      key: "status",
      header: "Status",
      cell: (u) =>
        u.is_active ? (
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
      cell: (u) => (
        <div className="flex justify-end gap-1 opacity-70 transition group-hover:opacity-100">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setEditing(u);
            }}
            className="rounded-lg p-1.5 text-muted hover:bg-surface-3 hover:text-ink"
            aria-label={`Edit ${u.name}`}
          >
            <Pencil className="h-4 w-4" />
          </button>
          {u.id !== actor.id && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                remove.reset();
                setDeleting(u);
              }}
              className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-600"
              aria-label={`Delete ${u.name}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Users"
        description="People who can sign in, their roles, and which companies and branches they can work in."
        breadcrumbs={[{ label: "Administration" }, { label: "Users" }]}
        actions={
          <Button icon={<UserPlus className="h-4 w-4" />} onClick={() => setEditing("new")}>
            Add user
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <FilterBar>
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search by name or email…"
            className="w-full lg:w-80"
          />
          <div className="w-full lg:w-52">
            <Select
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by role"
            >
              <option value="">All roles</option>
              {Object.entries(ROLE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex-1" />
          <p className="text-sm text-muted">
            <span className="font-semibold text-ink">{data?.total ?? 0}</span> users
          </p>
        </FilterBar>
        <DataTable columns={columns} rows={data?.data} loading={isLoading || isFetching} rowKey={(u) => u.id} onRowClick={(u) => setEditing(u)} />
        <Pagination page={data} onChange={setPage} />
      </Card>

      {editing && <UserDrawer user={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        loading={remove.isPending}
        title="Delete user?"
        confirmLabel="Delete user"
        message={
          <div className="space-y-2">
            <p>
              <span className="font-semibold text-ink">{deleting?.name}</span> will lose access immediately. Their past activity stays in the ledger. Consider deactivating instead.
            </p>
            {remove.error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">{remove.error.message}</p>}
          </div>
        }
      />
    </div>
  );
}

function AccessSummary({ user }: { user: ManagedUser }) {
  if (user.role === "super_admin") {
    return <Badge tone="violet">All companies</Badge>;
  }

  if (user.role === "company_admin") {
    const companies = user.companies ?? [];
    if (companies.length === 0) return <span className="text-xs text-muted">No companies</span>;
    return (
      <div className="flex flex-wrap gap-1">
        {companies.map((c) => (
          <span key={c.id} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[11px] font-semibold">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: c.color }} />
            {c.name}
          </span>
        ))}
      </div>
    );
  }

  const branches = user.branches ?? [];
  if (branches.length === 0) return <span className="text-xs text-muted">No branches</span>;
  const shown = branches.slice(0, 3);
  return (
    <div className="flex flex-wrap gap-1">
      {shown.map((b) => (
        <span key={b.id} title={b.name} className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-2">
          {b.code}
        </span>
      ))}
      {branches.length > shown.length && <span className="rounded-md bg-surface-3 px-1.5 py-0.5 text-[11px] font-semibold text-muted">+{branches.length - shown.length}</span>}
    </div>
  );
}
