"use client";

import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Building, Mail, MapPin, Pencil, Phone, Plus, Trash2, UserRound } from "lucide-react";
import { http } from "@/lib/api";
import { date, money } from "@/lib/format";
import { useApiMutation, useDebounced, usePermissions, useScopedQuery, useTransientState } from "@/lib/hooks";
import type { Paginated, Partner } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Field, FormGrid, Input, Switch, Textarea } from "@/components/ui/form";
import { Avatar, FilterBar, PageHeader, SearchInput, Tabs } from "@/components/ui/misc";
import { ConfirmDialog, Drawer } from "@/components/ui/overlay";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { ErrorBanner } from "@/components/documents/parts";

export interface PartnerConfig {
  /** API resource and query-key prefix. */
  resource: "suppliers" | "customers";
  title: string;
  singular: string;
  description: string;
  countKey: "purchase_orders_count" | "sales_orders_count";
  sumKey: "purchase_orders_sum_total" | "sales_orders_sum_total";
  countLabel: string;
  sumLabel: string;
  documentsLabel: string;
  documentHref: (id: number) => string;
  breadcrumb: string;
}

interface RecentDocument {
  id: number;
  number: string;
  status: string;
  order_date: string;
  total: number;
  branch?: { id: number; name: string } | null;
}

type PartnerDetail = Partner & { recent_documents: RecentDocument[] };

type StatusFilter = "all" | "active" | "inactive";

export function PartnerPage({ config }: { config: PartnerConfig }) {
  const permissions = usePermissions();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const [formTarget, setFormTarget] = useTransientState<Partner | "new" | null>(null);
  const [detailId, setDetailId] = useTransientState<number | null>(null);

  const { data, isLoading, isFetching } = useScopedQuery([config.resource, "list", status, debounced, page], () =>
    http.get<Paginated<Partner>>(config.resource, {
      status: status === "all" ? undefined : status,
      search: debounced,
      page,
    }),
  );

  const columns: Column<Partner>[] = [
    {
      key: "name",
      header: "Name",
      cell: (p) => (
        <div className="flex items-center gap-3">
          <Avatar name={p.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink">{p.name}</p>
            <p className="font-mono text-[11px] text-muted">{p.code ?? "—"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      cell: (p) => (
        <div className="min-w-0 text-[13px]">
          <p className="truncate text-ink">{p.contact_person ?? "—"}</p>
          <p className="truncate text-xs text-muted">{p.email ?? p.phone ?? ""}</p>
        </div>
      ),
    },
    { key: "city", header: "City", cell: (p) => <span className="text-ink-2">{p.city ?? "—"}</span> },
    { key: "terms", header: "Terms", cell: (p) => <span className="text-ink-2">{p.payment_terms} days</span> },
    { key: "count", header: config.countLabel, align: "right", cell: (p) => <span className="tabular font-medium">{p[config.countKey] ?? 0}</span> },
    {
      key: "sum",
      header: config.sumLabel,
      align: "right",
      cell: (p) => <span className="tabular font-semibold">{money(Number(p[config.sumKey] ?? 0))}</span>,
    },
    {
      key: "status",
      header: "Status",
      cell: (p) =>
        p.is_active ? (
          <Badge tone="green" dot>
            Active
          </Badge>
        ) : (
          <Badge tone="slate" dot>
            Inactive
          </Badge>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={config.title}
        description={config.description}
        breadcrumbs={[{ label: config.breadcrumb }, { label: config.title }]}
        actions={
          <Button icon={<Plus className="h-4 w-4" />} onClick={() => setFormTarget("new")}>
            New {config.singular.toLowerCase()}
          </Button>
        }
      />

      <Card>
        <FilterBar>
          <Tabs<StatusFilter>
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            tabs={[
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
          <div className="flex-1" />
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder={`Search ${config.title.toLowerCase()}…`}
            className="w-full lg:w-80"
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading || isFetching}
          rowKey={(p) => p.id}
          onRowClick={(p) => setDetailId(p.id)}
          footer={<Pagination page={data} onChange={setPage} />}
        />
      </Card>

      {detailId !== null && (
        <PartnerDetailDrawer
          config={config}
          id={detailId}
          canDelete={permissions.manageInventory}
          onClose={() => setDetailId(null)}
          onEdit={(partner) => {
            setDetailId(null);
            setFormTarget(partner);
          }}
        />
      )}

      {formTarget !== null && (
        <PartnerFormDrawer
          config={config}
          partner={formTarget === "new" ? null : formTarget}
          onClose={() => setFormTarget(null)}
          onSaved={(partner) => {
            setFormTarget(null);
            setDetailId(partner.id);
          }}
        />
      )}
    </div>
  );
}

/* ---------- Detail drawer ---------- */

function PartnerDetailDrawer({
  config,
  id,
  canDelete,
  onClose,
  onEdit,
}: {
  config: PartnerConfig;
  id: number;
  canDelete: boolean;
  onClose: () => void;
  onEdit: (partner: Partner) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { data } = useScopedQuery([config.resource, "detail", id], () => http.get<PartnerDetail>(`${config.resource}/${id}`));

  const remove = useApiMutation(() => http.delete<{ message: string }>(`${config.resource}/${id}`), {
    invalidate: [[config.resource]],
    success: (result) => result.message,
    onSuccess: onClose,
  });

  return (
    <Drawer
      open
      onClose={onClose}
      title={data?.name ?? "Loading…"}
      description={data?.code ?? undefined}
      footer={
        data && (
          <>
            {canDelete && (
              <Button variant="ghost" className="mr-auto text-red-600 hover:bg-red-500/10" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirmDelete(true)}>
                Delete
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button icon={<Pencil className="h-4 w-4" />} onClick={() => onEdit(data)}>
              Edit
            </Button>
          </>
        )
      }
    >
      {!data ? (
        <div className="space-y-3">
          <div className="skeleton h-24 w-full rounded-2xl" />
          <div className="skeleton h-48 w-full rounded-2xl" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-surface-2 p-5">
            <div className="relative flex items-center gap-4">
              <Avatar name={data.name} size="lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-bold">{data.name}</p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {data.is_active ? (
                    <Badge tone="green" dot>
                      Active
                    </Badge>
                  ) : (
                    <Badge tone="slate" dot>
                      Inactive
                    </Badge>
                  )}
                  <Badge tone="brand">{data.payment_terms} day terms</Badge>
                  {data.lead_time_days !== undefined && <Badge tone="slate">{data.lead_time_days} day delivery</Badge>}
                </div>
              </div>
            </div>
            <div className="relative mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-surface p-3">
                <p className="text-xs text-muted">{config.countLabel}</p>
                <p className="tabular text-lg font-bold">{data[config.countKey] ?? data.recent_documents.length}</p>
              </div>
              <div className="rounded-xl bg-surface p-3">
                <p className="text-xs text-muted">{config.sumLabel}</p>
                <p className="tabular text-lg font-bold">{money(Number(data[config.sumKey] ?? 0))}</p>
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <ContactItem icon={<UserRound className="h-4 w-4" />} label="Contact person" value={data.contact_person} />
            <ContactItem icon={<Mail className="h-4 w-4" />} label="Email" value={data.email} />
            <ContactItem icon={<Phone className="h-4 w-4" />} label="Phone" value={data.phone} />
            <ContactItem icon={<MapPin className="h-4 w-4" />} label="Address" value={[data.address, data.city].filter(Boolean).join(", ")} />
            <ContactItem icon={<Building className="h-4 w-4" />} label="Tax number" value={data.tax_number} />
          </dl>

          {data.notes && (
            <div className="rounded-xl border border-line bg-surface-2 p-4 text-sm text-ink-2">
              <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Notes</p>
              {data.notes}
            </div>
          )}

          <div>
            <p className="mb-2 text-xs font-semibold tracking-wide text-muted uppercase">Recent {config.documentsLabel}</p>
            {data.recent_documents.length === 0 ? (
              <p className="rounded-xl border border-dashed border-line py-6 text-center text-sm text-muted">No {config.documentsLabel} yet.</p>
            ) : (
              <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                {data.recent_documents.map((doc) => (
                  <li key={doc.id}>
                    <Link href={config.documentHref(doc.id)} onClick={onClose} className="flex items-center gap-3 px-4 py-3 transition hover:bg-surface-2">
                      <span className="min-w-0 flex-1">
                        <span className="block font-mono text-sm font-semibold">{doc.number}</span>
                        <span className="block text-xs text-muted">
                          {date(doc.order_date)} · {doc.branch?.name ?? "—"}
                        </span>
                      </span>
                      <StatusBadge status={doc.status} />
                      <span className="tabular w-24 text-right text-sm font-semibold">{money(doc.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title={`Delete ${config.singular.toLowerCase()}?`}
        message={`${data?.name ?? "This record"} will be removed. If it already has ${config.documentsLabel}, it will be deactivated instead so history stays intact.`}
        confirmLabel="Delete"
      />
    </Drawer>
  );
}

function ContactItem({ icon, label, value }: { icon: ReactNode; label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line p-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-muted">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="truncate font-medium text-ink">{value || "—"}</dd>
      </div>
    </div>
  );
}

/* ---------- Form drawer ---------- */

interface PartnerFormState {
  name: string;
  code: string;
  contact_person: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  tax_number: string;
  payment_terms: string;
  lead_time_days: string;
  notes: string;
  is_active: boolean;
}

function toForm(partner: Partner | null): PartnerFormState {
  return {
    name: partner?.name ?? "",
    code: partner?.code ?? "",
    contact_person: partner?.contact_person ?? "",
    email: partner?.email ?? "",
    phone: partner?.phone ?? "",
    address: partner?.address ?? "",
    city: partner?.city ?? "",
    tax_number: partner?.tax_number ?? "",
    payment_terms: String(partner?.payment_terms ?? 30),
    lead_time_days: String(partner?.lead_time_days ?? 7),
    notes: partner?.notes ?? "",
    is_active: partner?.is_active ?? true,
  };
}

function PartnerFormDrawer({
  config,
  partner,
  onClose,
  onSaved,
}: {
  config: PartnerConfig;
  partner: Partner | null;
  onClose: () => void;
  onSaved: (partner: Partner) => void;
}) {
  const [form, setForm] = useState<PartnerFormState>(() => toForm(partner));
  const set = <K extends keyof PartnerFormState>(key: K, value: PartnerFormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useApiMutation(
    (body: Record<string, unknown>) =>
      partner ? http.put<Partner>(`${config.resource}/${partner.id}`, body) : http.post<Partner>(config.resource, body),
    {
      invalidate: [[config.resource]],
      success: partner ? `${config.singular} updated` : `${config.singular} created`,
      onSuccess: onSaved,
    },
  );

  const isSupplier = config.resource === "suppliers";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const { lead_time_days: leadTime, ...fields } = form;
    save.mutate({
      ...fields,
      ...(isSupplier ? { lead_time_days: leadTime === "" ? null : Number(leadTime) } : {}),
      code: form.code || null,
      contact_person: form.contact_person || null,
      email: form.email || null,
      phone: form.phone || null,
      address: form.address || null,
      city: form.city || null,
      tax_number: form.tax_number || null,
      notes: form.notes || null,
      payment_terms: form.payment_terms === "" ? null : Number(form.payment_terms),
    });
  };

  const err = (field: string) => save.error?.field(field);
  const formId = `${config.resource}-form`;

  return (
    <Drawer
      open
      onClose={onClose}
      title={partner ? `Edit ${config.singular.toLowerCase()}` : `New ${config.singular.toLowerCase()}`}
      description={partner ? partner.name : `Add a ${config.singular.toLowerCase()} to this company.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} loading={save.isPending}>
            {partner ? "Save changes" : `Create ${config.singular.toLowerCase()}`}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} className="space-y-5">
        {save.error && !Object.keys(save.error.errors).length && <ErrorBanner message={save.error.message} />}
        <FormGrid>
          <Field label="Name" required error={err("name")} className="sm:col-span-2">
            {(id) => <Input id={id} value={form.name} onChange={(e) => set("name", e.target.value)} invalid={!!err("name")} autoFocus />}
          </Field>
          <Field label="Code" error={err("code")} hint="Optional internal reference">
            {(id) => <Input id={id} value={form.code} onChange={(e) => set("code", e.target.value)} className="font-mono" />}
          </Field>
          <Field label="Payment terms" error={err("payment_terms")}>
            {(id) => (
              <Input id={id} type="number" min={0} max={365} value={form.payment_terms} onChange={(e) => set("payment_terms", e.target.value)} trailing="days" />
            )}
          </Field>
          {isSupplier && (
            <Field label="Usual delivery time" error={err("lead_time_days")} hint="Used for reorder planning until enough real deliveries are recorded">
              {(id) => (
                <Input id={id} type="number" inputMode="numeric" min={1} max={365} value={form.lead_time_days} onChange={(e) => set("lead_time_days", e.target.value)} trailing="days" />
              )}
            </Field>
          )}
          <Field label="Contact person" error={err("contact_person")}>
            {(id) => <Input id={id} value={form.contact_person} onChange={(e) => set("contact_person", e.target.value)} />}
          </Field>
          <Field label="Email" error={err("email")}>
            {(id) => <Input id={id} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} invalid={!!err("email")} />}
          </Field>
          <Field label="Phone" error={err("phone")}>
            {(id) => <Input id={id} value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
          </Field>
          <Field label="Tax number" error={err("tax_number")}>
            {(id) => <Input id={id} value={form.tax_number} onChange={(e) => set("tax_number", e.target.value)} />}
          </Field>
          <Field label="Address" error={err("address")}>
            {(id) => <Input id={id} value={form.address} onChange={(e) => set("address", e.target.value)} />}
          </Field>
          <Field label="City" error={err("city")}>
            {(id) => <Input id={id} value={form.city} onChange={(e) => set("city", e.target.value)} />}
          </Field>
          <Field label="Notes" error={err("notes")} className="sm:col-span-2">
            {(id) => <Textarea id={id} value={form.notes} onChange={(e) => set("notes", e.target.value)} />}
          </Field>
        </FormGrid>
        <div className="rounded-xl border border-line bg-surface-2 p-4">
          <Switch
            checked={form.is_active}
            onChange={(value) => set("is_active", value)}
            label="Active"
            description={`Inactive ${config.title.toLowerCase()} are hidden from new documents.`}
          />
        </div>
      </form>
    </Drawer>
  );
}
