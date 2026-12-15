"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Inbox } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Paginated } from "@/lib/types";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
  align?: "left" | "right" | "center";
  /** Leave this column out of the phone card layout. */
  hideOnMobile?: boolean;
  /** Label shown beside the value on phones; defaults to the header when it is plain text. */
  mobileLabel?: string;
  /** Row actions: pinned to the card's top-right corner on phones. */
  actions?: boolean;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[] | undefined;
  loading?: boolean;
  rowKey: (row: T) => string | number;
  onRowClick?: (row: T) => void;
  empty?: ReactNode;
  footer?: ReactNode;
  dense?: boolean;
  className?: string;
  /** Render rows as cards on phones (default). Turn off for tables that must keep their grid. */
  stackOnMobile?: boolean;
}

const alignClass = { left: "text-left", right: "text-right", center: "text-center" };

export function DataTable<T>({ columns, rows, loading, rowKey, onRowClick, empty, footer, dense, className, stackOnMobile = true }: DataTableProps<T>) {
  const showSkeleton = loading && !rows?.length;

  return (
    <div className={cn("overflow-hidden", className)}>
      <div className="overflow-x-auto">
        <table className={cn("w-full min-w-[640px] border-collapse text-sm", stackOnMobile && "table-stack")}>
          <thead>
            <tr className="border-b border-line bg-surface-2/70">
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={cn(
                    "px-4 py-2.5 text-[11px] font-semibold tracking-wider whitespace-nowrap text-muted uppercase first:pl-5 last:pr-5",
                    alignClass[column.align ?? "left"],
                    column.headerClassName,
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={cn("transition-opacity", loading && rows?.length ? "opacity-60" : "")}>
            {showSkeleton &&
              Array.from({ length: 6 }).map((_, index) => (
                <tr key={index} className="border-b border-line last:border-0">
                  {columns.map((column) => (
                    <td key={column.key} className="px-4 py-3.5 first:pl-5 last:pr-5">
                      <div className="skeleton h-4 w-full max-w-[160px]" />
                    </td>
                  ))}
                </tr>
              ))}
            {!showSkeleton &&
              rows?.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={cn(
                    "group border-b border-line transition-colors last:border-0",
                    onRowClick && "cursor-pointer hover:bg-brand/[0.03]",
                  )}
                >
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      data-label={column.mobileLabel ?? (typeof column.header === "string" ? column.header : undefined)}
                      data-mobile={column.hideOnMobile ? "hide" : undefined}
                      data-cell={column.actions ? "actions" : undefined}
                      className={cn(
                        "px-4 align-middle first:pl-5 last:pr-5",
                        dense ? "py-2" : "py-3",
                        alignClass[column.align ?? "left"],
                        column.className,
                      )}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {!loading && rows && rows.length === 0 && (empty ?? <EmptyRows />)}
      {footer}
    </div>
  );
}

function EmptyRows() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-surface-3 text-muted">
        <Inbox className="h-5 w-5" />
      </div>
      <p className="text-sm font-medium text-ink">Nothing here yet</p>
      <p className="text-xs text-muted">Try adjusting your filters.</p>
    </div>
  );
}

export function Pagination<T>({ page, onChange }: { page: Paginated<T> | undefined; onChange: (page: number) => void }) {
  if (!page || page.total === 0) return null;

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm sm:flex-row">
      <p className="text-muted">
        Showing <span className="font-semibold text-ink">{page.from}</span>–<span className="font-semibold text-ink">{page.to}</span> of{" "}
        <span className="font-semibold text-ink">{page.total.toLocaleString()}</span>
      </p>
      <div className="flex items-center gap-1">
        <PageButton disabled={page.current_page <= 1} onClick={() => onChange(page.current_page - 1)} aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </PageButton>
        {pageWindow(page.current_page, page.last_page).map((n, i) =>
          n === null ? (
            <span key={`gap-${i}`} className="px-1.5 text-muted">
              …
            </span>
          ) : (
            <PageButton key={n} active={n === page.current_page} onClick={() => onChange(n)}>
              {n}
            </PageButton>
          ),
        )}
        <PageButton disabled={page.current_page >= page.last_page} onClick={() => onChange(page.current_page + 1)} aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </PageButton>
      </div>
    </div>
  );
}

function PageButton({ active, className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-[13px] font-semibold transition disabled:opacity-40",
        active ? "bg-brand text-on-brand" : "text-ink-2 hover:bg-surface-3",
        className,
      )}
      {...props}
    />
  );
}

function pageWindow(current: number, last: number): (number | null)[] {
  if (last <= 7) return Array.from({ length: last }, (_, i) => i + 1);
  const pages = new Set([1, last, current - 1, current, current + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
  const result: (number | null)[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) result.push(null);
    result.push(n);
  });
  return result;
}
