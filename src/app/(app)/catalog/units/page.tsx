"use client";

import { useState, type FormEvent } from "react";
import { Pencil, Plus, Ruler, Trash2 } from "lucide-react";
import { http } from "@/lib/api";
import { useApiMutation, usePermissions, useScopedQuery, useTransientState } from "@/lib/hooks";
import type { Unit } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, FormGrid, Input, Switch } from "@/components/ui/form";
import { ConfirmDialog, Modal } from "@/components/ui/overlay";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { DataTable, type Column } from "@/components/ui/table";

type Editing = Unit | "new" | null;

export default function UnitsPage() {
  const permissions = usePermissions();
  const [editing, setEditing] = useTransientState<Editing>(null);
  const [deleting, setDeleting] = useTransientState<Unit | null>(null);
  const { data, isLoading } = useScopedQuery(["units"], () => http.get<Unit[]>("units"));

  const remove = useApiMutation((unit: Unit) => http.delete(`units/${unit.id}`), {
    invalidate: [["units"], ["products"]],
    success: "Unit deleted",
    onSuccess: () => setDeleting(null),
  });

  const columns: Column<Unit>[] = [
    {
      key: "name",
      header: "Unit",
      cell: (u) => (
        <span className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/10 font-mono text-xs font-bold text-brand">{u.short_name}</span>
          <span className="font-medium">{u.name}</span>
        </span>
      ),
    },
    { key: "short", header: "Abbreviation", cell: (u) => <span className="font-mono text-sm">{u.short_name}</span> },
    {
      key: "decimal",
      header: "Quantities",
      cell: (u) => (u.allow_decimal ? <Badge tone="violet">Decimal</Badge> : <Badge tone="slate">Whole numbers</Badge>),
    },
    { key: "products", header: "Products", align: "right", cell: (u) => <span className="tabular font-semibold">{u.products_count ?? 0}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      cell: (u) =>
        permissions.manageInventory && (
          <span className="inline-flex gap-1">
            <button onClick={() => setEditing(u)} className="rounded-lg p-1.5 text-muted hover:bg-surface-3 hover:text-ink" aria-label={`Edit ${u.name}`}>
              <Pencil className="h-4 w-4" />
            </button>
            <button onClick={() => setDeleting(u)} className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-500" aria-label={`Delete ${u.name}`}>
              <Trash2 className="h-4 w-4" />
            </button>
          </span>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Units of measure"
        description="How quantities are counted for each product."
        actions={
          permissions.manageInventory && (
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>
              New unit
            </Button>
          )
        }
      />
      <Card>
        <DataTable
          columns={columns}
          rows={data}
          loading={isLoading}
          rowKey={(u) => u.id}
          empty={<EmptyState icon={<Ruler className="h-6 w-6" />} title="No units yet" description="Create units such as pieces, boxes or kilograms." />}
        />
      </Card>

      {editing && <UnitModal unit={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting)}
          loading={remove.isPending}
          title={`Delete “${deleting.name}”?`}
          message={`${deleting.products_count ?? 0} product(s) use this unit and will be left without one. This cannot be undone.`}
          confirmLabel="Delete unit"
        />
      )}
    </div>
  );
}

function UnitModal({ unit, onClose }: { unit?: Unit; onClose: () => void }) {
  const [name, setName] = useState(unit?.name ?? "");
  const [shortName, setShortName] = useState(unit?.short_name ?? "");
  const [allowDecimal, setAllowDecimal] = useState(unit?.allow_decimal ?? false);

  const save = useApiMutation(
    (payload: Record<string, unknown>) => (unit ? http.put<Unit>(`units/${unit.id}`, payload) : http.post<Unit>("units", payload)),
    { invalidate: [["units"], ["products"]], success: unit ? "Unit updated" : "Unit created", onSuccess: onClose },
  );
  const errors = save.error?.errors ?? {};

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ name, short_name: shortName, allow_decimal: allowDecimal });
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={unit ? "Edit unit" : "New unit"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="unit-form" loading={save.isPending}>
            {unit ? "Save" : "Create"}
          </Button>
        </>
      }
    >
      <form id="unit-form" onSubmit={submit} className="space-y-4">
        <FormGrid>
          <Field label="Name" required error={errors.name?.[0]}>
            {(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} placeholder="Kilogram" invalid={!!errors.name} autoFocus />}
          </Field>
          <Field label="Abbreviation" required error={errors.short_name?.[0]}>
            {(id) => <Input id={id} value={shortName} onChange={(e) => setShortName(e.target.value)} placeholder="kg" invalid={!!errors.short_name} className="font-mono" />}
          </Field>
        </FormGrid>
        <Switch checked={allowDecimal} onChange={setAllowDecimal} label="Allow decimal quantities" description="For weights, lengths and volumes." />
      </form>
    </Modal>
  );
}
