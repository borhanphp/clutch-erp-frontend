"use client";

import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { http } from "@/lib/api";
import { useApiMutation } from "@/lib/hooks";
import type { Company } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Field, FormGrid, Input, Select, Switch } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { COMPANY_COLORS, CURRENCIES } from "./shared";

interface CompanyModalProps {
  company: Company | null;
  onClose: () => void;
}

/** Create (company = null) or edit a company. Mounted only while open. */
export function CompanyModal({ company, onClose }: CompanyModalProps) {
  const { refresh } = useSession();
  const [form, setForm] = useState({
    name: company?.name ?? "",
    code: company?.code ?? "",
    legal_name: company?.legal_name ?? "",
    tax_number: company?.tax_number ?? "",
    email: company?.email ?? "",
    phone: company?.phone ?? "",
    address: company?.address ?? "",
    currency: company?.currency ?? "",
    color: company?.color ?? COMPANY_COLORS[0],
    is_active: company?.is_active ?? true,
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useApiMutation(
    (body: typeof form) => (company ? http.put<Company>(`companies/${company.id}`, body) : http.post<Company>("companies", body)),
    {
      invalidate: [["admin", "companies"], ["admin", "branches"]],
      success: company ? "Company updated" : "Company created",
      onSuccess: () => {
        void refresh();
        onClose();
      },
    },
  );
  const err = (field: string) => save.error?.field(field);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({ ...form, currency: form.currency || "" });
  };

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={company ? `Edit ${company.name}` : "New company"}
      description="Each company keeps its own catalog, partners and document numbering."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="company-form" loading={save.isPending}>
            {company ? "Save changes" : "Create company"}
          </Button>
        </>
      }
    >
      <form id="company-form" onSubmit={submit} className="space-y-5">
        <div className="flex items-center gap-4 rounded-xl border border-line bg-surface-2 p-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-bold text-white shadow-card" style={{ background: form.color }}>
            {(form.code || "CO").slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{form.name || "Company name"}</p>
            <p className="text-xs text-muted">Brand colour</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {COMPANY_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => set("color", color)}
                  className={cn("flex h-6 w-6 items-center justify-center rounded-full ring-offset-2 ring-offset-surface-2 transition", form.color === color && "ring-2 ring-ink/40")}
                  style={{ background: color }}
                  aria-label={`Use colour ${color}`}
                >
                  {form.color === color && <Check className="h-3.5 w-3.5 text-white" />}
                </button>
              ))}
              <input
                type="color"
                value={form.color}
                onChange={(e) => set("color", e.target.value)}
                className="h-6 w-8 cursor-pointer rounded border border-line bg-transparent"
                aria-label="Custom colour"
              />
            </div>
          </div>
        </div>

        <FormGrid>
          <Field label="Company name" required error={err("name")}>
            {(id) => <Input id={id} value={form.name} onChange={(e) => set("name", e.target.value)} invalid={!!err("name")} autoFocus />}
          </Field>
          <Field label="Code" required error={err("code")} hint="Short unique code, e.g. APX">
            {(id) => (
              <Input id={id} value={form.code} maxLength={12} onChange={(e) => set("code", e.target.value.toUpperCase())} invalid={!!err("code")} className="font-mono uppercase" />
            )}
          </Field>
          <Field label="Legal name" error={err("legal_name")}>
            {(id) => <Input id={id} value={form.legal_name} onChange={(e) => set("legal_name", e.target.value)} />}
          </Field>
          <Field label="Tax number" error={err("tax_number")}>
            {(id) => <Input id={id} value={form.tax_number} onChange={(e) => set("tax_number", e.target.value)} />}
          </Field>
          <Field label="Email" error={err("email")}>
            {(id) => <Input id={id} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} invalid={!!err("email")} />}
          </Field>
          <Field label="Phone" error={err("phone")}>
            {(id) => <Input id={id} value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
          </Field>
          <Field label="Address" error={err("address")} className="sm:col-span-2">
            {(id) => <Input id={id} value={form.address} onChange={(e) => set("address", e.target.value)} />}
          </Field>
          <Field label="Currency" error={err("currency")} hint="Leave as organization default unless this company trades in another currency.">
            {(id) => (
              <Select id={id} value={form.currency} onChange={(e) => set("currency", e.target.value)}>
                <option value="">Organization default</option>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex items-end pb-1">
            <Switch checked={form.is_active} onChange={(v) => set("is_active", v)} label="Active" description="Inactive companies stay visible but are flagged." />
          </div>
        </FormGrid>
      </form>
    </Modal>
  );
}
