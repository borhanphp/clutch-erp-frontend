"use client";

import { useQuery } from "@tanstack/react-query";
import { Building2, Mail, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { http } from "@/lib/api";
import { money, num } from "@/lib/format";
import { useApiMutation, usePermissions, useTransientState } from "@/lib/hooks";
import type { Company } from "@/lib/types";
import { useSession } from "@/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/misc";
import { ConfirmDialog } from "@/components/ui/overlay";
import { CompanyModal } from "@/components/settings/company-modal";
import { NoAccess } from "@/components/settings/shared";

export default function CompaniesPage() {
  const { manageCompanies, manageOrganization } = usePermissions();
  const { refresh } = useSession();
  const [editing, setEditing] = useTransientState<Company | "new" | null>(null);
  const [deleting, setDeleting] = useTransientState<Company | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "companies"],
    queryFn: () => http.get<Company[]>("companies"),
    enabled: manageCompanies,
  });

  const remove = useApiMutation((company: Company) => http.delete(`companies/${company.id}`), {
    invalidate: [["admin", "companies"]],
    success: "Company deleted",
    onSuccess: () => {
      setDeleting(null);
      void refresh();
    },
  });

  if (!manageCompanies) {
    return (
      <div>
        <PageHeader title="Companies" breadcrumbs={[{ label: "Administration" }, { label: "Companies" }]} />
        <NoAccess what="companies" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Companies"
        description="Legal entities in your organization. Each has its own catalog, partners and branches."
        breadcrumbs={[{ label: "Administration" }, { label: "Companies" }]}
        actions={
          manageOrganization && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>
              New company
            </Button>
          )
        }
      />

      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="space-y-4 p-6">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-16 w-full" />
            </Card>
          ))}
        </div>
      ) : data?.length ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {data.map((company) => (
            <CompanyCard
              key={company.id}
              company={company}
              canDelete={manageOrganization}
              onEdit={() => setEditing(company)}
              onDelete={() => {
                remove.reset();
                setDeleting(company);
              }}
            />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState icon={<Building2 className="h-6 w-6" />} title="No companies yet" description="Create your first company to start adding branches and products." />
        </Card>
      )}

      {editing && <CompanyModal company={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        loading={remove.isPending}
        title="Delete company?"
        confirmLabel="Delete company"
        message={
          <div className="space-y-2">
            <p>
              <span className="font-semibold text-ink">{deleting?.name}</span> and all of its branches, products and partners will be removed. This cannot be undone.
            </p>
            {remove.error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400">{remove.error.message}</p>}
          </div>
        }
      />
    </div>
  );
}

function CompanyCard({ company, canDelete, onEdit, onDelete }: { company: Company; canDelete: boolean; onEdit: () => void; onDelete: () => void }) {
  const stats = [
    { label: "Branches", value: num(company.branches_count ?? 0) },
    { label: "Products", value: num(company.products_count ?? 0) },
    { label: "Users", value: num(company.users_count ?? 0) },
    { label: "Stock value", value: money(company.stock_value ?? 0, { compact: true }) },
  ];

  return (
    <Card className="group relative overflow-hidden transition hover:shadow-pop">
      <div className="h-1.5 w-full" style={{ background: company.color }} />
      <div className="relative p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-card" style={{ background: company.color }}>
              {company.code.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{company.name}</p>
              <p className="truncate text-xs text-muted">{company.legal_name ?? "No legal name"}</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <span className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-ink-2">{company.code}</span>
            {company.is_active ? (
              <Badge tone="green" dot>
                Active
              </Badge>
            ) : (
              <Badge tone="slate" dot>
                Inactive
              </Badge>
            )}
          </div>
        </div>

        <div className="mt-4 space-y-1.5 text-xs text-muted">
          {company.email && (
            <p className="flex items-center gap-2 truncate">
              <Mail className="h-3.5 w-3.5 shrink-0" /> {company.email}
            </p>
          )}
          {company.address && (
            <p className="flex items-center gap-2 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0" /> {company.address}
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-3 sm:grid-cols-4">
          {stats.map((stat) => (
            <div key={stat.label} className="min-w-0">
              <p className="tabular truncate text-sm font-bold">{stat.value}</p>
              <p className="truncate text-[11px] text-muted">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs text-muted">{company.currency ? `Trades in ${company.currency}` : "Organization currency"}</span>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" icon={<Pencil className="h-3.5 w-3.5" />} onClick={onEdit}>
              Edit
            </Button>
            {canDelete && (
              <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-500/10 hover:text-red-600" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={onDelete}>
                Delete
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
