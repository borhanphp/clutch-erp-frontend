"use client";

import { useMemo } from "react";
import { qty } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";

/** Small colored chip for a product category. */
export function CategoryChip({ category }: { category?: { name: string; color: string } | null }) {
  if (!category) return <span className="text-xs text-muted">—</span>;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-3/70 px-2 py-0.5 text-xs font-medium text-ink-2">
      <span className="h-2 w-2 rounded-sm" style={{ background: category.color }} />
      {category.name}
    </span>
  );
}

/** Signed quantity, green for inbound and red for outbound. */
export function SignedQty({ value, unit, className }: { value: number; unit?: string | null; className?: string }) {
  const positive = value > 0;
  return (
    <span
      className={cn(
        "tabular font-semibold",
        positive ? "text-emerald-600 dark:text-emerald-400" : value < 0 ? "text-red-600 dark:text-red-400" : "text-muted",
        className,
      )}
    >
      {positive ? "+" : ""}
      {qty(value, unit)}
    </span>
  );
}

/** Lookup of branch id → branch for the active company (accessible branches only). */
export function useBranchLookup() {
  const { company } = useSession();
  return useMemo(() => new Map(company.branches.map((b) => [b.id, b])), [company.branches]);
}

/** Product cell: name plus monospaced SKU. */
export function ProductCell({ name, sku }: { name?: string; sku?: string }) {
  return (
    <span className="block min-w-0">
      <span className="block truncate font-medium text-ink">{name ?? "—"}</span>
      {sku && <span className="block font-mono text-[11px] text-muted">{sku}</span>}
    </span>
  );
}
