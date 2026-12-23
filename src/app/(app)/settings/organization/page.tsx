"use client";

import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building, Building2, Globe, ImagePlus, Lock, Mail, Phone, Save, Store, Users } from "lucide-react";
import { http } from "@/lib/api";
import { useApiMutation, usePermissions } from "@/lib/hooks";
import type { Organization } from "@/lib/types";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, FormGrid, Input, Select } from "@/components/ui/form";
import { PageHeader, Skeleton } from "@/components/ui/misc";
import { LogoMark } from "@/components/layout/logo";
import { CURRENCIES, ImageActions } from "@/components/settings/shared";

interface OrganizationPayload {
  organization: Organization;
  stats: { companies: number; branches: number; users: number };
}

const DATE_FORMATS = [
  { value: "d M Y", label: "09 Dec 2026" },
  { value: "d/m/Y", label: "09/12/2026" },
  { value: "m/d/Y", label: "12/09/2026" },
  { value: "Y-m-d", label: "2026-12-09" },
];

function timezones(): string[] {
  try {
    return Intl.supportedValuesOf("timeZone");
  } catch {
    return ["UTC", "Australia/Sydney", "Australia/Melbourne", "Australia/Brisbane", "Asia/Dhaka", "Europe/London", "America/New_York"];
  }
}

export default function OrganizationPage() {
  const { data, isLoading } = useQuery({ queryKey: ["admin", "organization"], queryFn: () => http.get<OrganizationPayload>("organization") });

  return (
    <div>
      <PageHeader
        title="Organization"
        description="Group-wide identity and defaults shared by every company."
        breadcrumbs={[{ label: "Administration" }, { label: "Organization" }]}
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          {isLoading || !data ? (
            <Card className="space-y-4 p-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </Card>
          ) : (
            <OrganizationForm key={data.organization.id} organization={data.organization} />
          )}
        </div>
        <OrganizationSummary data={data} />
      </div>
    </div>
  );
}

function OrganizationForm({ organization }: { organization: Organization }) {
  const { manageOrganization } = usePermissions();
  const { refresh } = useSession();
  const [form, setForm] = useState({
    name: organization.name ?? "",
    tagline: organization.tagline ?? "",
    legal_name: organization.legal_name ?? "",
    email: organization.email ?? "",
    phone: organization.phone ?? "",
    website: organization.website ?? "",
    address: organization.address ?? "",
    currency: organization.currency ?? "USD",
    timezone: organization.timezone ?? "UTC",
    date_format: organization.date_format ?? "d M Y",
  });
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const save = useApiMutation((body: typeof form) => http.put<Organization>("organization", body), {
    invalidate: [["admin", "organization"]],
    success: "Organization settings saved",
    onSuccess: () => void refresh(),
  });
  const err = (field: string) => save.error?.field(field);
  const readOnly = !manageOrganization;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(form);
  };

  return (
    <form onSubmit={submit}>
      <Card>
        <CardHeader
          icon={<Building className="h-[18px] w-[18px]" />}
          title="Organization profile"
          description="Shown across the app and used as the default for new companies."
          action={
            readOnly && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-3 px-2.5 py-1 text-xs font-semibold text-muted">
                <Lock className="h-3 w-3" /> Read only
              </span>
            )
          }
        />
        <CardBody className="space-y-6">
          <OrganizationLogo organization={organization} canEdit={!readOnly} />
          <fieldset disabled={readOnly} className="space-y-4">
            <FormGrid>
              <Field label="Display name" required error={err("name")}>
                {(id) => <Input id={id} value={form.name} onChange={(e) => set("name")(e.target.value)} invalid={!!err("name")} />}
              </Field>
              <Field label="Tagline" error={err("tagline")} hint="The line under the name in the sidebar. Leave blank to hide it.">
                {(id) => (
                  <Input id={id} value={form.tagline} onChange={(e) => set("tagline")(e.target.value)} maxLength={60} placeholder="e.g. Mobile repair & accessories" invalid={!!err("tagline")} />
                )}
              </Field>
              <Field label="Legal name" error={err("legal_name")}>
                {(id) => <Input id={id} value={form.legal_name} onChange={(e) => set("legal_name")(e.target.value)} />}
              </Field>
              <Field label="Email" error={err("email")}>
                {(id) => <Input id={id} type="email" value={form.email} onChange={(e) => set("email")(e.target.value)} leading={<Mail className="h-4 w-4" />} invalid={!!err("email")} />}
              </Field>
              <Field label="Phone" error={err("phone")}>
                {(id) => <Input id={id} value={form.phone} onChange={(e) => set("phone")(e.target.value)} leading={<Phone className="h-4 w-4" />} />}
              </Field>
              <Field label="Website" error={err("website")}>
                {(id) => <Input id={id} value={form.website} onChange={(e) => set("website")(e.target.value)} leading={<Globe className="h-4 w-4" />} placeholder="https://" />}
              </Field>
              <Field label="Address" error={err("address")}>
                {(id) => <Input id={id} value={form.address} onChange={(e) => set("address")(e.target.value)} />}
              </Field>
            </FormGrid>

            <div className="border-t border-line pt-5">
              <p className="mb-3 text-sm font-semibold">Regional defaults</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field label="Currency" required error={err("currency")} hint="Companies can override this.">
                  {(id) => (
                    <Select id={id} value={form.currency} onChange={(e) => set("currency")(e.target.value)}>
                      {[...new Set([form.currency, ...CURRENCIES])].map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Timezone" required error={err("timezone")}>
                  {(id) => (
                    <Select id={id} value={form.timezone} onChange={(e) => set("timezone")(e.target.value)}>
                      {[...new Set([form.timezone, ...timezones()])].map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field label="Date format" required error={err("date_format")}>
                  {(id) => (
                    <Select id={id} value={form.date_format} onChange={(e) => set("date_format")(e.target.value)}>
                      {DATE_FORMATS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              </div>
            </div>
          </fieldset>
        </CardBody>
        {!readOnly && (
          <div className="flex justify-end border-t border-line bg-surface-2 px-5 py-3.5">
            <Button type="submit" loading={save.isPending} icon={<Save className="h-4 w-4" />}>
              Save changes
            </Button>
          </div>
        )}
      </Card>
    </form>
  );
}

function OrganizationLogo({ organization, canEdit }: { organization: Organization; canEdit: boolean }) {
  const { refresh } = useSession();
  const queryClient = useQueryClient();

  return (
    <div className="flex items-center gap-4 rounded-xl border border-line bg-surface-2 p-4">
      <LogoMark src={organization.logo_url} className="h-16 w-16 rounded-xl shadow-card [&>svg]:h-8 [&>svg]:w-8" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Logo</p>
        <p className="mb-2 text-xs text-muted">Shown at the top of the sidebar. JPG, PNG or WebP, up to 2 MB. Square logos fit best.</p>
        {canEdit && (
          <ImageActions<Organization>
            path="organization/logo"
            field="logo"
            hasImage={!!organization.logo_url}
            addLabel="Upload logo"
            changeLabel="Change logo"
            icon={<ImagePlus className="h-4 w-4" />}
            saved="Logo"
            onSaved={() => {
              void queryClient.invalidateQueries({ queryKey: ["admin", "organization"] });
              void refresh();
            }}
          />
        )}
      </div>
    </div>
  );
}

function OrganizationSummary({ data }: { data?: OrganizationPayload }) {
  const stats = [
    { label: "Companies", value: data?.stats.companies, icon: Building2 },
    { label: "Branches", value: data?.stats.branches, icon: Store },
    { label: "Users", value: data?.stats.users, icon: Users },
  ];

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-2xl bg-sidebar p-6 text-white shadow-card">
        <div className="relative">
          <div className="flex items-center gap-3">
            {data?.organization.logo_url && <LogoMark src={data.organization.logo_url} className="h-11 w-11" />}
            <p className="text-[11px] font-bold tracking-[0.12em] text-[var(--sidebar-accent)] uppercase">Organization</p>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight">{data?.organization.name ?? "—"}</p>
          <p className="mt-1 text-sm text-stone-400">{data?.organization.legal_name ?? "No legal name set"}</p>
          <div className="mt-6 grid grid-cols-1 gap-3 min-[400px]:grid-cols-3">
            {stats.map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <Icon className="h-4 w-4 text-[var(--sidebar-accent)]" />
                <p className="tabular mt-2 text-xl font-bold">{value ?? "–"}</p>
                <p className="text-[11px] text-stone-400">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Card>
        <CardHeader title="How the hierarchy works" />
        <CardBody className="space-y-3 text-sm text-ink-2">
          <p>
            <span className="font-semibold text-ink">Organization</span> holds group-wide defaults like currency and timezone.
          </p>
          <p>
            <span className="font-semibold text-ink">Companies</span> own their catalog, suppliers, customers and document numbering.
          </p>
          <p>
            <span className="font-semibold text-ink">Branches</span> hold stock and raise purchase orders, sales and transfers.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
