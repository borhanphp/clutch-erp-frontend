"use client";

import { Building2, Check, ChevronsUpDown, Layers, Store, Warehouse } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Dropdown } from "@/components/ui/misc";

const branchIcon = { warehouse: Warehouse, store: Store, office: Building2 };

export function ContextSwitcher() {
  const { companies, company, branch, setCompany, setBranch } = useSession();

  return (
    <div className="flex min-w-0 items-center rounded-xl border border-line bg-surface p-1 shadow-card">
      <Dropdown
        align="left"
        className="w-72"
        trigger={({ toggle, open }) => (
          <button
            onClick={toggle}
            className={cn("flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-surface-3", open && "bg-surface-3")}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white" style={{ background: company.color }}>
              {company.code.slice(0, 2)}
            </span>
            <span className="hidden min-w-0 sm:block">
              <span className="block truncate text-[13px] leading-tight font-semibold">{company.name}</span>
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted" />
          </button>
        )}
      >
        {(close) => (
          <div>
            <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wider text-muted uppercase">Companies</p>
            {companies.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setCompany(c.id);
                  close();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-surface-3"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-md text-[10px] font-bold text-white" style={{ background: c.color }}>
                  {c.code.slice(0, 2)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="block text-xs text-muted">
                    {c.branches.length} branch{c.branches.length === 1 ? "" : "es"}
                  </span>
                </span>
                {c.id === company.id && <Check className="h-4 w-4 text-brand" />}
              </button>
            ))}
          </div>
        )}
      </Dropdown>

      <span className="mx-0.5 h-5 w-px bg-line" />

      <Dropdown
        align="left"
        className="w-72"
        trigger={({ toggle, open }) => {
          const Icon = branch ? branchIcon[branch.type] ?? Store : Layers;
          return (
            <button
              onClick={toggle}
              className={cn("flex min-w-0 items-center gap-2 rounded-lg px-2.5 py-1.5 text-left transition hover:bg-surface-3", open && "bg-surface-3")}
            >
              <Icon className="h-4 w-4 shrink-0 text-muted" />
              <span className="max-w-[96px] truncate text-[13px] font-semibold min-[400px]:max-w-[130px] sm:max-w-[180px]">{branch?.name ?? "All branches"}</span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted" />
            </button>
          );
        }}
      >
        {(close) => (
          <div>
            <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wider text-muted uppercase">Branch scope</p>
            <BranchOption
              icon={<Layers className="h-4 w-4" />}
              label="All branches"
              sub={`Combined view of ${company.branches.length} locations`}
              selected={!branch}
              onClick={() => {
                setBranch(null);
                close();
              }}
            />
            <div className="my-1 h-px bg-line" />
            {company.branches.map((b) => {
              const Icon = branchIcon[b.type] ?? Store;
              return (
                <BranchOption
                  key={b.id}
                  icon={<Icon className="h-4 w-4" />}
                  label={b.name}
                  sub={`${b.code} · ${b.type}`}
                  selected={branch?.id === b.id}
                  onClick={() => {
                    setBranch(b.id);
                    close();
                  }}
                />
              );
            })}
          </div>
        )}
      </Dropdown>
    </div>
  );
}

function BranchOption({ icon, label, sub, selected, onClick }: { icon: React.ReactNode; label: string; sub: string; selected: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-surface-3">
      <span className={cn("flex h-7 w-7 items-center justify-center rounded-md", selected ? "bg-brand/10 text-brand" : "bg-surface-3 text-muted")}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{label}</span>
        <span className="block truncate text-xs text-muted capitalize">{sub}</span>
      </span>
      {selected && <Check className="h-4 w-4 text-brand" />}
    </button>
  );
}
