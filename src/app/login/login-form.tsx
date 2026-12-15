"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { ApiError, BRANCH_KEY, COMPANY_KEY, http, setToken } from "@/lib/api";
import type { User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

const DEMO_ACCOUNTS = [
  { label: "Super admin", email: "admin@clutch.test" },
  { label: "Company admin", email: "apex.admin@clutch.test" },
  { label: "Branch manager", email: "manager@clutch.test" },
  { label: "Staff", email: "staff@clutch.test" },
];

const initials = (label: string) =>
  label
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase();

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const result = await http.post<{ token: string; user: User }>("auth/login", { email, password });
      setToken(result.token);
      localStorage.removeItem(COMPANY_KEY);
      localStorage.removeItem(BRANCH_KEY);
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full navigation so the app shell boots with a clean client state
      window.location.href = "/dashboard";
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to sign in.");
      setLoading(false);
    }
  };

  return (
    <>
      <form onSubmit={submit} className="mt-7 space-y-4">
        {error && <div role="alert" className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400">{error}</div>}

        <Field label="Email address">
          {(id) => (
            <Input
              id={id}
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              leading={<Mail className="h-4 w-4" />}
              className="h-11"
            />
          )}
        </Field>

        <Field label="Password">
          {(id) => (
            <div className="relative">
              <Input
                id={id}
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                leading={<Lock className="h-4 w-4" />}
                className="h-11 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted hover:text-ink"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          )}
        </Field>

        <Button type="submit" size="lg" loading={loading} className="mt-2 h-11 w-full">
          Sign in {!loading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      <div className="mt-7 flex items-center gap-3 text-[11px] font-semibold tracking-wider text-muted uppercase">
        <span className="h-px flex-1 bg-line" />
        Try a demo account
        <span className="h-px flex-1 bg-line" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {DEMO_ACCOUNTS.map((account) => {
          const active = email === account.email;
          return (
            <button
              key={account.email}
              type="button"
              onClick={() => {
                setEmail(account.email);
                setPassword("password");
                setError(null);
              }}
              aria-pressed={active}
              className={cn(
                "group flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition",
                active ? "border-brand/50 bg-brand/5 ring-2 ring-[var(--ring)]" : "border-line bg-surface-2 hover:border-brand/40 hover:bg-surface",
              )}
            >
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold transition",
                  active ? "bg-brand text-on-brand" : "bg-surface-3 text-ink-2 group-hover:bg-brand/10 group-hover:text-brand",
                )}
              >
                {initials(account.label)}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-ink">{account.label}</span>
                <span className="block truncate text-[11px] text-muted">{account.email}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-[11px] text-muted">Demo password: <span className="font-mono font-semibold text-ink-2">password</span></p>
    </>
  );
}
