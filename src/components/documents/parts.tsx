"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardBody, CardHeader } from "@/components/ui/card";

/* ---------- Status stepper ---------- */

export interface Step {
  key: string;
  label: string;
  description?: ReactNode;
}

/**
 * Horizontal lifecycle indicator. `current` is the index of the reached step;
 * pass `cancelled` to grey the whole track out.
 */
export function StatusStepper({ steps, current, cancelled }: { steps: Step[]; current: number; cancelled?: boolean }) {
  return (
    <ol className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-0">
      {steps.map((step, index) => {
        const done = !cancelled && index <= current;
        const active = !cancelled && index === current;
        return (
          <li key={step.key} className="flex flex-1 items-center gap-3 sm:last:flex-none">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold transition",
                  done ? "bg-brand text-on-brand" : "border border-line-strong bg-surface text-muted",
                  active && "ring-4 ring-[var(--ring)]",
                )}
              >
                {done && index < current ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              <div className="min-w-0">
                <p className={cn("text-sm font-semibold whitespace-nowrap", done ? "text-ink" : "text-muted")}>{step.label}</p>
                {step.description && <p className="text-xs whitespace-nowrap text-muted">{step.description}</p>}
              </div>
            </div>
            {index < steps.length - 1 && (
              <div className="mx-4 hidden h-0.5 flex-1 overflow-hidden rounded-full bg-line sm:block">
                <div className={cn("h-full rounded-full bg-brand transition-all", !cancelled && index < current ? "w-full" : "w-0")} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/* ---------- Totals ---------- */

export interface TotalRow {
  label: ReactNode;
  value: ReactNode;
  strong?: boolean;
  muted?: boolean;
}

export function TotalsList({ rows }: { rows: TotalRow[] }) {
  return (
    <dl className="space-y-2.5 text-sm">
      {rows.map((row, index) =>
        row.strong ? (
          <div key={index} className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
            <dt className="font-semibold text-ink">{row.label}</dt>
            <dd className="tabular text-xl font-bold tracking-tight text-ink">{row.value}</dd>
          </div>
        ) : (
          <div key={index} className="flex items-baseline justify-between gap-4">
            <dt className="text-muted">{row.label}</dt>
            <dd className={cn("tabular font-medium", row.muted ? "text-muted" : "text-ink")}>{row.value}</dd>
          </div>
        ),
      )}
    </dl>
  );
}

/* ---------- Timeline ---------- */

export interface TimelineEvent {
  key: string;
  title: ReactNode;
  time: ReactNode;
  description?: ReactNode;
  tone?: "brand" | "green" | "amber" | "red" | "slate";
}

const timelineDots = {
  brand: "bg-brand",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  slate: "bg-stone-400",
};

export function Timeline({ events }: { events: TimelineEvent[] }) {
  if (events.length === 0) return <p className="py-4 text-center text-sm text-muted">No activity yet.</p>;
  return (
    <ol className="relative space-y-5 pl-5 before:absolute before:top-1.5 before:bottom-1.5 before:left-[5px] before:w-px before:bg-line">
      {events.map((event) => (
        <li key={event.key} className="relative">
          <span
            className={cn("absolute top-1 -left-5 h-[11px] w-[11px] rounded-full ring-4 ring-surface", timelineDots[event.tone ?? "brand"])}
          />
          <p className="text-sm font-semibold text-ink">{event.title}</p>
          <p className="text-xs text-muted">{event.time}</p>
          {event.description && <div className="mt-1 text-xs text-ink-2">{event.description}</div>}
        </li>
      ))}
    </ol>
  );
}

/* ---------- Info card ---------- */

export function InfoCard({ title, icon, children, action }: { title: string; icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} icon={icon} action={action} />
      <CardBody className="space-y-1 text-sm">{children}</CardBody>
    </Card>
  );
}

export function InfoLine({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === "") return null;
  return (
    <div className="flex items-start justify-between gap-4 py-1">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium text-ink">{children}</span>
    </div>
  );
}

/* ---------- Loading & not found ---------- */

export function DocumentSkeleton() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-10 w-72" />
      <div className="skeleton h-20 w-full rounded-2xl" />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="skeleton h-96 rounded-2xl xl:col-span-2" />
        <div className="skeleton h-96 rounded-2xl" />
      </div>
    </div>
  );
}

/** Inline banner for a failed mutation or request. */
export function ErrorBanner({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm font-medium text-red-600 dark:text-red-400">{message}</div>
  );
}

/** Compact number input used inside line-item tables. */
export function CellInput({
  value,
  onChange,
  invalid,
  prefix,
  suffix,
  className,
  min = 0,
  step = "any",
  ariaLabel,
}: {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  prefix?: string;
  suffix?: string;
  className?: string;
  min?: number;
  step?: string;
  ariaLabel?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      {prefix && <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-xs text-muted">{prefix}</span>}
      <input
        type="number"
        inputMode="decimal"
        min={min}
        step={step}
        value={value}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "tabular h-9 w-full rounded-lg border border-line bg-surface text-right text-sm transition hover:border-line-strong focus:border-brand focus:ring-4 focus:ring-[var(--ring)] focus:outline-none",
          "aria-[invalid=true]:border-red-500",
          prefix ? "pl-6" : "pl-2.5",
          suffix ? (suffix.length > 1 ? "pr-11" : "pr-7") : "pr-2.5",
        )}
      />
      {suffix && <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-xs text-muted">{suffix}</span>}
    </div>
  );
}

/** Parse a numeric form string, defaulting to 0. */
export function n(value: string | number | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Normalise the `counts` payload (Laravel returns [] when empty). */
export function statusCounts(counts: unknown): Record<string, number> {
  if (!counts || Array.isArray(counts)) return {};
  return Object.fromEntries(Object.entries(counts as Record<string, unknown>).map(([k, v]) => [k, Number(v) || 0]));
}
