"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Search, X } from "lucide-react";
import { cn, type Tone } from "@/lib/utils";
import { initials } from "@/lib/format";
import { useTransientState } from "@/lib/hooks";

/* ---------- Page header ---------- */

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: { label: string; href?: string }[];
  meta?: ReactNode;
}

export function PageHeader({ title, description, actions, breadcrumbs, meta }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {breadcrumbs && (
          <nav className="mb-2 flex items-center gap-1 text-xs font-medium text-muted">
            {breadcrumbs.map((crumb, index) => (
              <span key={crumb.label} className="flex items-center gap-1">
                {index > 0 && <ChevronRight className="h-3 w-3" />}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-ink">
                    {crumb.label}
                  </Link>
                ) : (
                  <span>{crumb.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {meta}
        </div>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- Stat card ---------- */

const accentStyles: Record<Tone, string> = {
  brand: "bg-brand/10 text-brand",
  blue: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  green: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  amber: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  red: "bg-red-500/10 text-red-700 dark:text-red-400",
  violet: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  slate: "bg-stone-500/10 text-stone-600 dark:text-stone-300",
};

interface StatCardProps {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: Tone;
  delta?: number | null;
  deltaLabel?: string;
  hint?: ReactNode;
  loading?: boolean;
  /** When true a negative delta is good (e.g. costs). */
  invertDelta?: boolean;
}

export function StatCard({ label, value, icon, tone = "brand", delta, deltaLabel, hint, loading, invertDelta }: StatCardProps) {
  const positive = (delta ?? 0) >= 0;
  const good = invertDelta ? !positive : positive;

  return (
    <div className="group relative min-w-0 overflow-hidden rounded-2xl border border-line bg-surface p-3.5 shadow-card transition hover:shadow-pop sm:p-5">
      <div className="relative flex items-start justify-between gap-2">
        <p className="min-w-0 text-[12px] leading-snug font-medium text-muted sm:text-[13px]">{label}</p>
        <div className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9", accentStyles[tone])}>{icon}</div>
      </div>
      <div className="relative mt-2 sm:mt-3">
        {loading ? (
          <div className="skeleton h-7 w-24 sm:h-8 sm:w-32" />
        ) : (
          <p className="tabular truncate text-xl leading-tight font-bold tracking-tight text-ink sm:text-[26px]">{value}</p>
        )}
        <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:mt-2 sm:text-xs">
          {delta !== undefined && delta !== null && !loading && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold",
                good ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-red-500/10 text-red-600 dark:text-red-400",
              )}
            >
              {positive ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
              {Math.abs(delta).toFixed(1)}%
            </span>
          )}
          {(deltaLabel || hint) && <span className="text-muted">{deltaLabel ?? hint}</span>}
        </div>
      </div>
    </div>
  );
}

/* ---------- Tabs ---------- */

interface TabsProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  tabs: { value: T; label: string; count?: number }[];
  className?: string;
}

export function Tabs<T extends string>({ value, onChange, tabs, className }: TabsProps<T>) {
  return (
    <div className={cn("flex gap-1 overflow-x-auto rounded-xl bg-surface-3/70 p-1", className)}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          onClick={() => onChange(tab.value)}
          className={cn(
            "flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap transition",
            value === tab.value ? "bg-surface text-ink shadow-card" : "text-muted hover:text-ink",
          )}
        >
          {tab.label}
          {tab.count !== undefined && (
            <span
              className={cn(
                "rounded-md px-1.5 py-px text-[11px] tabular",
                value === tab.value ? "bg-brand/10 text-brand" : "bg-surface-3 text-muted",
              )}
            >
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/* ---------- Search ---------- */

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="h-9.5 w-full rounded-lg border border-line bg-surface pr-8 pl-9 text-sm shadow-[0_1px_2px_rgb(16_24_40/0.04)] transition placeholder:text-muted/70 hover:border-line-strong focus:border-brand focus:ring-4 focus:ring-[var(--ring)] focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-ink"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

/* ---------- Empty state ---------- */

export function EmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="relative mb-4">
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-surface text-brand shadow-card">{icon}</div>
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ---------- Avatar ---------- */

const avatarColors = ["bg-[#2d6a57]", "bg-[#3b5b7e]", "bg-[#8a5a2b]", "bg-[#6d4c6a]", "bg-[#55652c]", "bg-[#8c3f36]"];

export function Avatar({ name, src, size = "md", className }: { name: string; src?: string | null; size?: "sm" | "md" | "lg"; className?: string }) {
  const color = avatarColors[name.split("").reduce((sum, c) => sum + c.charCodeAt(0), 0) % avatarColors.length];
  const sizes = { sm: "h-7 w-7 text-[11px]", md: "h-9 w-9 text-xs", lg: "h-12 w-12 text-sm" };
  if (src) {
    // Plain img: pictures are served from the API's storage, whose host differs per deployment.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} className={cn("shrink-0 rounded-full bg-surface-3 object-cover", sizes[size], className)} />;
  }
  return (
    <div className={cn("flex shrink-0 items-center justify-center rounded-full font-bold text-white", color, sizes[size], className)}>
      {initials(name)}
    </div>
  );
}

/* ---------- Company mark ---------- */

/**
 * The company's logo, or its colour badge with the first letters of its code when it has none.
 * Size it with className (defaults to 28px).
 */
export function CompanyMark({ company, className }: { company: { code: string; color: string; logo_url?: string | null }; className?: string }) {
  if (company.logo_url) {
    return (
      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-white", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={company.logo_url} alt="" className="h-full w-full object-contain" />
      </span>
    );
  }
  return (
    <span
      className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-white", className)}
      style={{ background: company.color }}
    >
      {company.code.slice(0, 2).toUpperCase()}
    </span>
  );
}

/* ---------- Dropdown menu ---------- */

interface DropdownProps {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: "left" | "right";
  className?: string;
}

export function Dropdown({ trigger, children, align = "right", className }: DropdownProps) {
  const [open, setOpen] = useTransientState(false);
  const ref = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Keep the panel on screen: on a phone a wide menu anchored mid-bar would otherwise spill off the edge.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    panel.style.translate = "";
    const margin = 8;
    const rect = panel.getBoundingClientRect();
    const overflowRight = rect.right - (window.innerWidth - margin);
    const overflowLeft = margin - rect.left;
    if (overflowRight > 0) panel.style.translate = `${-Math.min(overflowRight, rect.left - margin)}px 0`;
    else if (overflowLeft > 0) panel.style.translate = `${overflowLeft}px 0`;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, setOpen]);

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen(!open) })}
      {open && (
        <div
          ref={panelRef}
          className={cn(
            "animate-pop-in absolute z-40 mt-2 max-w-[calc(100vw-1rem)] min-w-[200px] overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-pop",
            align === "right" ? "right-0" : "left-0",
            className,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ icon, children, onClick, danger, active }: { icon?: ReactNode; children: ReactNode; onClick?: () => void; danger?: boolean; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition",
        danger ? "text-red-600 hover:bg-red-500/10" : "text-ink-2 hover:bg-surface-3 hover:text-ink",
        active && "bg-brand/10 text-brand",
      )}
    >
      {icon && <span className="text-muted [&>svg]:h-4 [&>svg]:w-4">{icon}</span>}
      {children}
    </button>
  );
}

/* ---------- Skeleton & misc ---------- */

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} />;
}

/** Thin horizontal bar showing a share of a total. */
export function ProgressBar({ value, max, tone = "brand", className }: { value: number; max: number; tone?: Tone; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const colors: Record<Tone, string> = {
    brand: "bg-brand",
    blue: "bg-sky-500",
    green: "bg-emerald-500",
    amber: "bg-amber-500",
    red: "bg-red-500",
    violet: "bg-violet-500",
    slate: "bg-stone-400",
  };
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-surface-3", className)}>
      <div className={cn("h-full rounded-full transition-all duration-500", colors[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-col gap-3 border-b border-line px-5 py-3.5 lg:flex-row lg:items-center", className)}>{children}</div>;
}
