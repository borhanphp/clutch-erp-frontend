"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { BRANCH_KEY, COMPANY_KEY, getToken, http, setActiveTenant, setToken } from "@/lib/api";
import { setActiveCurrency } from "@/lib/format";
import type { AppContextPayload, Branch, ContextCompany, Organization, User } from "@/lib/types";

interface SessionValue {
  user: User;
  organization: Organization;
  companies: ContextCompany[];
  company: ContextCompany;
  branch: Branch | null;
  /** Stable identity of the current scope; part of every tenant query key. */
  scope: readonly [number, number | "all"];
  currency: string;
  setCompany: (companyId: number) => void;
  setBranch: (branchId: number | null) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const SessionContext = createContext<SessionValue | null>(null);

function readNumber(key: string): number | null {
  const value = localStorage.getItem(key);
  return value ? Number(value) || null : null;
}

export function SessionProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const queryClient = useQueryClient();
  const hasToken = getToken() !== null;

  const me = useQuery({ queryKey: ["me"], queryFn: () => http.get<User>("auth/me"), enabled: hasToken, staleTime: Infinity });
  const context = useQuery({
    queryKey: ["context"],
    queryFn: () => http.get<AppContextPayload>("context"),
    enabled: hasToken,
    staleTime: Infinity,
  });

  const [companyId, setCompanyId] = useState<number | null>(() => readNumber(COMPANY_KEY));
  const [branchId, setBranchId] = useState<number | null>(() => readNumber(BRANCH_KEY));

  useEffect(() => {
    if (!hasToken) window.location.replace("/login");
  }, [hasToken]);

  const companies = useMemo(() => context.data?.companies ?? [], [context.data]);
  const company = companies.find((c) => c.id === companyId) ?? companies[0] ?? null;
  const branch = company?.branches.find((b) => b.id === branchId) ?? null;

  // Keep storage in step with what is actually selectable (e.g. after access changes).
  useEffect(() => {
    if (!company) return;
    localStorage.setItem(COMPANY_KEY, String(company.id));
    if (branch) localStorage.setItem(BRANCH_KEY, String(branch.id));
    else localStorage.removeItem(BRANCH_KEY);
  }, [company, branch]);

  const currency = company?.currency || context.data?.organization.currency || "USD";
  setActiveCurrency(currency);
  setActiveTenant(company?.id ?? null, branch?.id ?? null);

  const setCompany = useCallback((id: number) => {
    localStorage.setItem(COMPANY_KEY, String(id));
    localStorage.removeItem(BRANCH_KEY);
    setCompanyId(id);
    setBranchId(null);
  }, []);

  const setBranch = useCallback((id: number | null) => {
    if (id) localStorage.setItem(BRANCH_KEY, String(id));
    else localStorage.removeItem(BRANCH_KEY);
    setBranchId(id);
  }, []);

  const refresh = useCallback(async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["me"] }), queryClient.invalidateQueries({ queryKey: ["context"] })]);
  }, [queryClient]);

  const logout = useCallback(async () => {
    try {
      await http.post("auth/logout");
    } catch {
      // The token may already be invalid; sign out locally regardless.
    }
    setToken(null);
    localStorage.removeItem(BRANCH_KEY);
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload clears all client state, including routes kept alive by Activity
    window.location.href = "/login";
  }, []);

  const value = useMemo<SessionValue | null>(() => {
    if (!me.data || !context.data || !company) return null;
    return {
      user: me.data,
      organization: context.data.organization,
      companies,
      company,
      branch,
      scope: [company.id, branch?.id ?? "all"] as const,
      currency,
      setCompany,
      setBranch,
      refresh,
      logout,
    };
  }, [me.data, context.data, companies, company, branch, currency, setCompany, setBranch, refresh, logout]);

  if (me.isError || context.isError) {
    return <SessionError message={(me.error ?? context.error)?.message} onRetry={refresh} />;
  }

  if (context.data && companies.length === 0) {
    return <SessionError message="Your account is not assigned to any company yet. Ask an administrator for access." onLogout={logout} />;
  }

  if (!value) return <>{fallback}</>;

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

function SessionError({ message, onRetry, onLogout }: { message?: string; onRetry?: () => void; onLogout?: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10 text-xl text-red-500">!</div>
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="mt-2 text-sm text-muted">{message ?? "We could not load your workspace."}</p>
        <div className="mt-6 flex justify-center gap-3">
          {onRetry && (
            <button onClick={onRetry} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white">
              Try again
            </button>
          )}
          <button
            onClick={
              onLogout ??
              (() => {
                setToken(null);
                // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload after sign-out
                window.location.href = "/login";
              })
            }
            className="rounded-lg border border-line px-4 py-2 text-sm font-medium"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside <SessionProvider>");
  return value;
}
