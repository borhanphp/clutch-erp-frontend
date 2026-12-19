"use client";

import { useState, type FormEvent } from "react";
import { BadgeCheck, Briefcase, Camera, Clock, KeyRound, Lock, Mail, Phone, Save, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { http } from "@/lib/api";
import { ago, dateTime } from "@/lib/format";
import { useApiMutation } from "@/lib/hooks";
import type { User } from "@/lib/types";
import { useSession } from "@/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, FormGrid, Input } from "@/components/ui/form";
import { Avatar, PageHeader } from "@/components/ui/misc";
import { ImageFileButton, ROLE_DESCRIPTIONS, ROLE_TONES } from "@/components/settings/shared";

interface ProfileBody {
  name: string;
  phone: string;
  job_title: string;
  current_password?: string;
  password?: string;
  password_confirmation?: string;
}

export default function ProfilePage() {
  const { user, companies } = useSession();

  const access =
    user.role === "super_admin" || user.role === "company_admin"
      ? companies.map((c) => c.name).join(", ")
      : companies.flatMap((c) => c.branches.map((b) => b.name)).join(", ");

  return (
    <div>
      <PageHeader title="Your profile" description="Update your details and password." breadcrumbs={[{ label: "Account" }, { label: "Profile" }]} />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <ProfileForm user={user} />
          <PasswordForm user={user} />
        </div>

        <Card className="h-fit overflow-hidden">
          <div className="h-24 bg-sidebar" />
          <div className="-mt-10 px-6 pb-6">
            <Avatar name={user.name} src={user.avatar_url} size="lg" className="h-20 w-20 text-xl ring-4 ring-surface" />
            <ProfilePicture user={user} />
            <p className="mt-3 text-lg font-bold tracking-tight">{user.name}</p>
            <p className="text-sm text-muted">{user.job_title ?? "No job title"}</p>
            <div className="mt-3">
              <Badge tone={ROLE_TONES[user.role]}>{user.role_label}</Badge>
            </div>
            <p className="mt-2 text-xs text-muted">{ROLE_DESCRIPTIONS[user.role]}</p>

            <dl className="mt-5 space-y-3 border-t border-line pt-5 text-sm">
              <InfoRow icon={<Mail className="h-4 w-4" />} label="Email" value={user.email} />
              <InfoRow icon={<Phone className="h-4 w-4" />} label="Phone" value={user.phone ?? "—"} />
              <InfoRow
                icon={<Clock className="h-4 w-4" />}
                label="Last sign-in"
                value={user.last_login_at ? <span title={dateTime(user.last_login_at)}>{ago(user.last_login_at)}</span> : "—"}
              />
              <InfoRow icon={<ShieldCheck className="h-4 w-4" />} label="Access" value={user.role === "super_admin" ? "All companies" : access || "—"} />
            </dl>
          </div>
        </Card>
      </div>
    </div>
  );
}

function ProfilePicture({ user }: { user: User }) {
  const { refresh } = useSession();
  const upload = useApiMutation(
    (file: File) => {
      const form = new FormData();
      form.append("avatar", file);
      return http.upload<User>("auth/avatar", form);
    },
    { success: "Profile picture updated", onSuccess: () => void refresh() },
  );
  const remove = useApiMutation(() => http.delete<User>("auth/avatar"), {
    success: "Profile picture removed",
    onSuccess: () => void refresh(),
  });
  const busy = upload.isPending || remove.isPending;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <ImageFileButton icon={<Camera className="h-4 w-4" />} loading={upload.isPending} disabled={busy} onFile={(file) => upload.mutate(file)}>
        {user.avatar_url ? "Change photo" : "Add photo"}
      </ImageFileButton>
      {user.avatar_url && (
        <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} loading={remove.isPending} disabled={busy} onClick={() => remove.mutate()}>
          Remove
        </Button>
      )}
    </div>
  );
}

function InfoRow({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-muted">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="font-medium break-words text-ink">{value}</dd>
      </div>
    </div>
  );
}

function ProfileForm({ user }: { user: User }) {
  const { refresh } = useSession();
  const [form, setForm] = useState({ name: user.name, phone: user.phone ?? "", job_title: user.job_title ?? "" });

  const save = useApiMutation((body: ProfileBody) => http.put<User>("auth/profile", body), {
    success: "Profile updated",
    onSuccess: () => void refresh(),
  });
  const err = (field: string) => save.error?.field(field);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(form);
  };

  return (
    <form onSubmit={submit}>
      <Card>
        <CardHeader icon={<UserRound className="h-[18px] w-[18px]" />} title="Personal details" description="How you appear to your team." />
        <CardBody>
          <FormGrid>
            <Field label="Full name" required error={err("name")}>
              {(id) => <Input id={id} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} invalid={!!err("name")} />}
            </Field>
            <Field label="Email" hint="Ask an administrator to change your sign-in email.">
              {(id) => <Input id={id} value={user.email} disabled leading={<Mail className="h-4 w-4" />} />}
            </Field>
            <Field label="Job title" error={err("job_title")}>
              {(id) => <Input id={id} value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} leading={<Briefcase className="h-4 w-4" />} />}
            </Field>
            <Field label="Phone" error={err("phone")}>
              {(id) => <Input id={id} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} leading={<Phone className="h-4 w-4" />} />}
            </Field>
          </FormGrid>
        </CardBody>
        <div className="flex justify-end border-t border-line bg-surface-2 px-5 py-3.5">
          <Button type="submit" loading={save.isPending} icon={<Save className="h-4 w-4" />}>
            Save details
          </Button>
        </div>
      </Card>
    </form>
  );
}

function PasswordForm({ user }: { user: User }) {
  const { refresh } = useSession();
  const empty = { current_password: "", password: "", password_confirmation: "" };
  const [form, setForm] = useState(empty);
  const [done, setDone] = useState(false);

  const save = useApiMutation((body: ProfileBody) => http.put<User>("auth/profile", body), {
    success: "Password changed",
    onSuccess: () => {
      setForm(empty);
      setDone(true);
      void refresh();
    },
  });
  const err = (field: string) => save.error?.field(field);
  const mismatch = form.password_confirmation.length > 0 && form.password !== form.password_confirmation;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (mismatch) return;
    setDone(false);
    save.mutate({ name: user.name, phone: user.phone ?? "", job_title: user.job_title ?? "", ...form });
  };

  return (
    <form onSubmit={submit}>
      <Card>
        <CardHeader icon={<Lock className="h-[18px] w-[18px]" />} title="Password" description="Use at least 8 characters. You stay signed in on this device." />
        <CardBody>
          {done && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <BadgeCheck className="h-4 w-4" /> Your password has been updated.
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Current password" required error={err("current_password")}>
              {(id) => (
                <Input
                  id={id}
                  type="password"
                  autoComplete="current-password"
                  required
                  value={form.current_password}
                  onChange={(e) => setForm({ ...form, current_password: e.target.value })}
                  invalid={!!err("current_password")}
                  leading={<KeyRound className="h-4 w-4" />}
                />
              )}
            </Field>
            <Field label="New password" required error={err("password")}>
              {(id) => (
                <Input
                  id={id}
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  invalid={!!err("password")}
                />
              )}
            </Field>
            <Field label="Confirm new password" required error={mismatch ? "Passwords do not match." : undefined}>
              {(id) => (
                <Input
                  id={id}
                  type="password"
                  autoComplete="new-password"
                  required
                  value={form.password_confirmation}
                  onChange={(e) => setForm({ ...form, password_confirmation: e.target.value })}
                  invalid={mismatch}
                />
              )}
            </Field>
          </div>
        </CardBody>
        <div className="flex justify-end border-t border-line bg-surface-2 px-5 py-3.5">
          <Button type="submit" loading={save.isPending} disabled={mismatch} icon={<Lock className="h-4 w-4" />}>
            Update password
          </Button>
        </div>
      </Card>
    </form>
  );
}
