"use client";

import { useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, Camera, KeyRound, ShieldCheck, Store, Warehouse } from "lucide-react";
import { http } from "@/lib/api";
import { useApiMutation } from "@/lib/hooks";
import type { ManagedUser, Role } from "@/lib/types";
import { cn, ROLE_LABELS } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormGrid, Input, Switch } from "@/components/ui/form";
import { Avatar, CompanyMark } from "@/components/ui/misc";
import { Drawer } from "@/components/ui/overlay";
import { ImageActions, ROLE_DESCRIPTIONS, ROLE_RANK, SectionTitle } from "./shared";

interface UserDrawerProps {
  user: ManagedUser | null;
  onClose: () => void;
}

const ALL_ROLES: Role[] = ["super_admin", "company_admin", "branch_manager", "staff"];

/** Create (user = null) or edit a user, including role and company/branch access. Mounted only while open. */
export function UserDrawer({ user, onClose }: UserDrawerProps) {
  const session = useSession();
  const actor = session.user;
  const isSelf = user?.id === actor.id;

  const assignableRoles = ALL_ROLES.filter((role) => actor.role === "super_admin" || ROLE_RANK[role] < ROLE_RANK[actor.role] || (isSelf && role === actor.role));

  const [form, setForm] = useState({
    name: user?.name ?? "",
    email: user?.email ?? "",
    password: "",
    role: (user?.role ?? (assignableRoles.includes("staff") ? "staff" : assignableRoles[0])) as Role,
    phone: user?.phone ?? "",
    job_title: user?.job_title ?? "",
    is_active: user?.is_active ?? true,
    company_ids: user?.companies?.map((c) => c.id) ?? [],
    branch_ids: user?.branches?.map((b) => b.id) ?? [],
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const queryClient = useQueryClient();
  // The picture saves on its own, straight away, so it is tracked apart from the form.
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url ?? null);
  const toggle = (key: "company_ids" | "branch_ids", id: number) =>
    setForm((f) => ({ ...f, [key]: f[key].includes(id) ? f[key].filter((x) => x !== id) : [...f[key], id] }));

  const save = useApiMutation(
    (body: typeof form) => {
      const payload: Record<string, unknown> = { ...body };
      if (!body.password) delete payload.password;
      return user ? http.put<ManagedUser>(`users/${user.id}`, payload) : http.post<ManagedUser>("users", payload);
    },
    {
      invalidate: [["admin", "users"], ["admin", "branches"], ["admin", "companies"]],
      success: user ? "User updated" : "User invited",
      onSuccess: () => {
        if (isSelf) void session.refresh();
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
      width="xl"
      title={user ? `Edit ${user.name}` : "Add user"}
      description="Roles decide what someone can do; access decides where they can do it."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="user-form" loading={save.isPending}>
            {user ? "Save changes" : "Create user"}
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="space-y-7">
        <section>
          <SectionTitle>Profile</SectionTitle>
          {user && (
            <div className="mb-4 flex items-center gap-4">
              <Avatar name={form.name || user.name} src={avatarUrl} size="lg" className="h-16 w-16 text-lg" />
              <ImageActions<ManagedUser>
                path={`users/${user.id}/avatar`}
                field="avatar"
                hasImage={!!avatarUrl}
                addLabel="Add photo"
                changeLabel="Change photo"
                icon={<Camera className="h-4 w-4" />}
                saved="Profile picture"
                onSaved={(updated) => {
                  setAvatarUrl(updated.avatar_url);
                  void queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === "admin" && query.queryKey[1] === "users" });
                  if (isSelf) void session.refresh();
                }}
              />
            </div>
          )}
          <FormGrid>
            <Field label="Full name" required error={err("name")}>
              {(id) => <Input id={id} value={form.name} onChange={(e) => set("name", e.target.value)} invalid={!!err("name")} autoFocus />}
            </Field>
            <Field label="Email" required error={err("email")}>
              {(id) => <Input id={id} type="email" value={form.email} onChange={(e) => set("email", e.target.value)} invalid={!!err("email")} />}
            </Field>
            <Field label="Job title" error={err("job_title")}>
              {(id) => <Input id={id} value={form.job_title} onChange={(e) => set("job_title", e.target.value)} />}
            </Field>
            <Field label="Phone" error={err("phone")}>
              {(id) => <Input id={id} value={form.phone} onChange={(e) => set("phone", e.target.value)} />}
            </Field>
            <Field label={user ? "New password" : "Password"} required={!user} error={err("password")} hint={user ? "Leave blank to keep the current password." : "At least 8 characters."}>
              {(id) => (
                <Input
                  id={id}
                  type="password"
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => set("password", e.target.value)}
                  invalid={!!err("password")}
                  leading={<KeyRound className="h-4 w-4" />}
                />
              )}
            </Field>
            <div className="flex items-end pb-1">
              <Switch checked={form.is_active} onChange={(v) => set("is_active", v)} disabled={isSelf} label="Active" description="Inactive users cannot sign in." />
            </div>
          </FormGrid>
        </section>

        <section>
          <SectionTitle>Role</SectionTitle>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {assignableRoles.map((role) => (
              <button
                key={role}
                type="button"
                disabled={isSelf}
                onClick={() => set("role", role)}
                className={cn(
                  "rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-70",
                  form.role === role ? "border-brand bg-brand/[0.06] ring-4 ring-[var(--ring)]" : "border-line hover:border-line-strong",
                )}
              >
                <p className="text-sm font-semibold">{ROLE_LABELS[role]}</p>
                <p className="mt-0.5 text-xs text-muted">{ROLE_DESCRIPTIONS[role]}</p>
              </button>
            ))}
          </div>
          {err("role") && <p className="mt-2 text-xs font-medium text-red-500">{err("role")}</p>}
          {isSelf && <p className="mt-2 text-xs text-muted">You can’t change your own role.</p>}
        </section>

        <section>
          <SectionTitle>Access</SectionTitle>
          {form.role === "super_admin" && (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-4 text-sm">
              <ShieldCheck className="h-5 w-5 text-brand" />
              <span>Super admins have full access to every company and branch.</span>
            </div>
          )}

          {form.role === "company_admin" && (
            <div className="space-y-2">
              <p className="text-xs text-muted">Company admins can work in every branch of the companies selected here.</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {session.companies.map((company) => (
                  <label
                    key={company.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition",
                      form.company_ids.includes(company.id) ? "border-brand/50 bg-brand/[0.04]" : "border-line hover:border-line-strong",
                    )}
                  >
                    <Checkbox checked={form.company_ids.includes(company.id)} onChange={() => toggle("company_ids", company.id)} />
                    <CompanyMark company={company} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{company.name}</span>
                      <span className="block text-xs text-muted">{company.branches.length} branches</span>
                    </span>
                  </label>
                ))}
              </div>
              {err("company_ids") && <p className="text-xs font-medium text-red-500">{err("company_ids")}</p>}
            </div>
          )}

          {(form.role === "branch_manager" || form.role === "staff") && (
            <div className="space-y-4">
              <p className="text-xs text-muted">Select the branches this person works in. They will only see these locations.</p>
              {session.companies.map((company) => {
                const ids = company.branches.map((b) => b.id);
                const allSelected = ids.length > 0 && ids.every((id) => form.branch_ids.includes(id));
                return (
                  <div key={company.id} className="overflow-hidden rounded-xl border border-line">
                    <div className="flex items-center justify-between bg-surface-2 px-3 py-2">
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: company.color }} />
                        {company.name}
                      </span>
                      <button
                        type="button"
                        className="text-xs font-semibold text-brand hover:underline"
                        onClick={() =>
                          set(
                            "branch_ids",
                            allSelected ? form.branch_ids.filter((id) => !ids.includes(id)) : [...new Set([...form.branch_ids, ...ids])],
                          )
                        }
                      >
                        {allSelected ? "Clear" : "Select all"}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
                      {company.branches.map((branch) => {
                        const Icon = branch.type === "warehouse" ? Warehouse : branch.type === "office" ? Building2 : Store;
                        return (
                          <label key={branch.id} className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-surface-2">
                            <Checkbox checked={form.branch_ids.includes(branch.id)} onChange={() => toggle("branch_ids", branch.id)} />
                            <Icon className="h-4 w-4 text-muted" />
                            <span className="min-w-0">
                              <span className="block truncate text-sm">{branch.name}</span>
                              <span className="block font-mono text-[11px] text-muted">{branch.code}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
              {err("branch_ids") && <p className="text-xs font-medium text-red-500">{err("branch_ids")}</p>}
            </div>
          )}
        </section>
      </form>
    </Drawer>
  );
}
