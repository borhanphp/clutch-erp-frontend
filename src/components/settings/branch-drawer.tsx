"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Building2, Store, Warehouse } from "lucide-react";
import { http } from "@/lib/api";
import { useApiMutation } from "@/lib/hooks";
import type { Branch, ManagedUser, Paginated } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Field, FormGrid, Input, Select, Switch } from "@/components/ui/form";
import { Drawer } from "@/components/ui/overlay";
import { SectionTitle } from "./shared";

const TYPES = [
  { value: "warehouse", label: "Warehouse", icon: Warehouse, hint: "Bulk storage & distribution" },
  { value: "store", label: "Store", icon: Store, hint: "Customer-facing outlet" },
  { value: "office", label: "Office", icon: Building2, hint: "Admin location" },
] as const;

interface BranchDrawerProps {
  branch: Branch | null;
  defaultCompanyId?: number;
  onClose: () => void;
}

/** Create (branch = null) or edit a branch. Mounted only while open. */
export function BranchDrawer({ branch, defaultCompanyId, onClose }: BranchDrawerProps) {
  const { companies, refresh } = useSession();
  const [form, setForm] = useState({
    company_id: branch?.company_id ?? defaultCompanyId ?? companies[0]?.id ?? 0,
    name: branch?.name ?? "",
    code: branch?.code ?? "",
    type: branch?.type ?? "warehouse",
    email: branch?.email ?? "",
    phone: branch?.phone ?? "",
    address: branch?.address ?? "",
    city: branch?.city ?? "",
    manager_id: branch?.manager_id ?? null,
    is_active: branch?.is_active ?? true,
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const users = useQuery({
    queryKey: ["admin", "users", "all"],
    queryFn: () => http.get<Paginated<ManagedUser>>("users", { per_page: 100 }),
  });

  const managerOptions = useMemo(
    () =>
      (users.data?.data ?? []).filter(
        (u) =>
          u.is_active &&
          (u.role === "super_admin" ||
            u.companies?.some((c) => c.id === form.company_id) ||
            u.branches?.some((b) => b.company_id === form.company_id)),
      ),
    [users.data, form.company_id],
  );

  const save = useApiMutation(
    (body: typeof form) => (branch ? http.put<Branch>(`branches/${branch.id}`, body) : http.post<Branch>("branches", body)),
    {
      invalidate: [["admin", "branches"], ["admin", "companies"]],
      success: branch ? "Branch updated" : "Branch created",
      onSuccess: () => {
        void refresh();
        onClose();
      },
    },
  );
  const err = (field: string) => save.error?.field(field);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(form);
  };

  return (
    <Drawer
      open
      onClose={onClose}
      title={branch ? `Edit ${branch.name}` : "New branch"}
      description="Branches hold stock and raise purchase orders, sales and transfers."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="branch-form" loading={save.isPending}>
            {branch ? "Save changes" : "Create branch"}
          </Button>
        </>
      }
    >
      <form id="branch-form" onSubmit={submit} className="space-y-7">
        <section>
          <SectionTitle>Identity</SectionTitle>
          <div className="space-y-4">
            <Field label="Company" required error={err("company_id")}>
              {(id) => (
                <Select id={id} value={form.company_id} onChange={(e) => set("company_id", Number(e.target.value))} disabled={!!branch && companies.length < 2}>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <FormGrid>
              <Field label="Branch name" required error={err("name")}>
                {(id) => <Input id={id} value={form.name} onChange={(e) => set("name", e.target.value)} invalid={!!err("name")} autoFocus />}
              </Field>
              <Field label="Code" required error={err("code")} hint="Unique within the company">
                {(id) => <Input id={id} value={form.code} maxLength={12} onChange={(e) => set("code", e.target.value.toUpperCase())} invalid={!!err("code")} className="font-mono" />}
              </Field>
            </FormGrid>
            <div>
              <p className="mb-1.5 text-[13px] font-medium text-ink-2">Type</p>
              <div className="grid grid-cols-3 gap-2">
                {TYPES.map(({ value, label, icon: Icon, hint }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => set("type", value)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition",
                      form.type === value ? "border-brand bg-brand/[0.06] ring-4 ring-[var(--ring)]" : "border-line hover:border-line-strong",
                    )}
                  >
                    <Icon className={cn("h-4 w-4", form.type === value ? "text-brand" : "text-muted")} />
                    <p className="mt-2 text-sm font-semibold">{label}</p>
                    <p className="text-[11px] text-muted">{hint}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section>
          <SectionTitle>Contact & location</SectionTitle>
          <FormGrid>
            <Field label="Email" error={err("email")}>
              {(id) => <Input id={id} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} invalid={!!err("email")} />}
            </Field>
            <Field label="Phone" error={err("phone")}>
              {(id) => <Input id={id} value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
            </Field>
            <Field label="Address" error={err("address")} className="sm:col-span-2">
              {(id) => <Input id={id} value={form.address} onChange={(e) => set("address", e.target.value)} />}
            </Field>
            <Field label="City" error={err("city")}>
              {(id) => <Input id={id} value={form.city} onChange={(e) => set("city", e.target.value)} />}
            </Field>
          </FormGrid>
        </section>

        <section>
          <SectionTitle>Operations</SectionTitle>
          <div className="space-y-4">
            <Field label="Branch manager" error={err("manager_id")} hint="People with access to this company.">
              {(id) => (
                <Select id={id} value={form.manager_id ?? ""} onChange={(e) => set("manager_id", e.target.value ? Number(e.target.value) : null)}>
                  <option value="">No manager</option>
                  {managerOptions.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} — {u.email}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Switch checked={form.is_active} onChange={(v) => set("is_active", v)} label="Active" description="Inactive branches keep their history but are flagged in lists." />
          </div>
        </section>
      </form>
    </Drawer>
  );
}
