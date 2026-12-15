"use client";

import { format, parseISO, subDays } from "date-fns";
import { CalendarRange, Download } from "lucide-react";
import { downloadCsv } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface DateRange {
  from: string;
  to: string;
}

export function lastDays(days: number): DateRange {
  const to = new Date();
  return { from: format(subDays(to, days - 1), "yyyy-MM-dd"), to: format(to, "yyyy-MM-dd") };
}

const QUICK_RANGES = [7, 30, 90];

/** Date inputs with 7/30/90-day shortcuts. */
export function DateRangePicker({ value, onChange }: { value: DateRange; onChange: (range: DateRange) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex rounded-lg bg-surface-3/70 p-0.5">
        {QUICK_RANGES.map((days) => {
          const range = lastDays(days);
          const active = range.from === value.from && range.to === value.to;
          return (
            <button
              key={days}
              type="button"
              onClick={() => onChange(range)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-semibold transition",
                active ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink",
              )}
            >
              {days}d
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 shadow-card">
        <CalendarRange className="h-4 w-4 text-muted" />
        <input
          type="date"
          value={value.from}
          max={value.to}
          onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })}
          className="h-8.5 bg-transparent text-[13px] outline-none"
          aria-label="From date"
        />
        <span className="text-muted">→</span>
        <input
          type="date"
          value={value.to}
          min={value.from}
          onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })}
          className="h-8.5 bg-transparent text-[13px] outline-none"
          aria-label="To date"
        />
      </div>
    </div>
  );
}

export function ExportButton({ filename, rows, disabled }: { filename: string; rows: Record<string, unknown>[]; disabled?: boolean }) {
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={<Download className="h-3.5 w-3.5" />}
      disabled={disabled || rows.length === 0}
      onClick={() => downloadCsv(filename, rows)}
    >
      Export CSV
    </Button>
  );
}

/** Inline single-hue share bar with the percentage printed beside it. */
export function ShareBar({ value, total }: { value: number; total: number }) {
  const share = total > 0 ? (Math.max(0, value) / total) * 100 : 0;
  return (
    <div className="flex items-center justify-end gap-2.5">
      <div className="h-1.5 w-24 overflow-hidden rounded-full" style={{ background: "var(--meter-track)" }}>
        <div className="h-full rounded-full" style={{ width: `${Math.max(share, share > 0 ? 2 : 0)}%`, background: "var(--series-1)" }} />
      </div>
      <span className="tabular w-11 text-right text-xs text-muted">{share.toFixed(1)}%</span>
    </div>
  );
}

/** Margin percentage with a bar; colour reflects healthy / thin / negative margin. */
export function MarginBar({ revenue, cost }: { revenue: number; cost: number }) {
  if (revenue <= 0) return <span className="text-xs text-muted">—</span>;
  const margin = ((revenue - cost) / revenue) * 100;
  const color = margin < 0 ? "bg-red-500" : margin < 15 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="flex items-center justify-end gap-2.5">
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-3">
        <div className={cn("h-full rounded-full", color)} style={{ width: `${Math.min(100, Math.max(2, Math.abs(margin)))}%` }} />
      </div>
      <span className={cn("tabular w-12 text-right text-xs font-semibold", margin < 0 ? "text-red-600 dark:text-red-400" : "text-ink")}>
        {margin.toFixed(1)}%
      </span>
    </div>
  );
}

export function rangeLabel(range: DateRange): string {
  return `${format(parseISO(range.from), "d MMM yyyy")} – ${format(parseISO(range.to), "d MMM yyyy")}`;
}

/** Legend entry for a chart: colour swatch and series name, with the series total beneath. */
export function LegendTotal({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div>
      <p className="flex items-center justify-end gap-1.5 text-xs text-muted">
        <span className="h-2 w-2 rounded-full" style={{ background: color }} />
        {label}
      </p>
      <p className="tabular text-sm font-bold text-ink">{value}</p>
    </div>
  );
}
