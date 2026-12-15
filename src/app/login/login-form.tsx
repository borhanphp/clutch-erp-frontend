"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { ApiError, BRANCH_KEY, COMPANY_KEY, http, setToken } from "@/lib/api";
import type { User } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";

const DEMO_ACCOUNTS = [
  { label: "Super admin", email: "admin@clutch.test" },
  { label: "Company admin", email: "apex.admin@clutch.test" },
  { label: "Branch manager", email: "manager@clutch.test" },
  { label: "Staff", email: "staff@clutch.test" },
];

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
      <form onSubmit={submit} className="mt-8 space-y-4">
        {error && <div className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400">{error}</div>}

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

        <Button type="submit" size="lg" loading={loading} className="w-full">
          Sign in {!loading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>

      <div className="mt-8 rounded-2xl border border-dashed border-line-strong bg-surface-2 p-4">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">Demo accounts · password “password”</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              onClick={() => {
                setEmail(account.email);
                setPassword("password");
              }}
              className="rounded-lg border border-line bg-surface px-3 py-2 text-left transition hover:border-brand/40 hover:shadow-card"
            >
              <span className="block text-xs font-semibold text-ink">{account.label}</span>
              <span className="block truncate text-[11px] text-muted">{account.email}</span>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
