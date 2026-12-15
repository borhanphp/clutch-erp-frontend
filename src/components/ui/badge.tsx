import type { ReactNode } from "react";
import { cn, MOVEMENT_STYLES, SERVICE_STATUS_STYLES, STATUS_STYLES, type Tone } from "@/lib/utils";

const tones: Record<Tone, string> = {
  slate: "bg-stone-500/10 text-stone-600 ring-stone-500/20 dark:text-stone-300",
  blue: "bg-sky-500/10 text-sky-700 ring-sky-500/20 dark:text-sky-300",
  green: "bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:text-emerald-300",
  amber: "bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300",
  red: "bg-red-500/10 text-red-700 ring-red-500/20 dark:text-red-300",
  violet: "bg-violet-500/10 text-violet-700 ring-violet-500/20 dark:text-violet-300",
  brand: "bg-brand/10 text-brand ring-brand/20",
};

const dots: Record<Tone, string> = {
  slate: "bg-stone-400",
  blue: "bg-sky-500",
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  violet: "bg-violet-500",
  brand: "bg-brand",
};

interface BadgeProps {
  tone?: Tone;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = "slate", dot, children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dots[tone])} />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? { label: status, tone: "slate" as Tone };
  return (
    <Badge tone={style.tone} dot>
      {style.label}
    </Badge>
  );
}

export function ServiceStatusBadge({ status }: { status: string }) {
  const style = SERVICE_STATUS_STYLES[status] ?? { label: status, tone: "slate" as Tone };
  return (
    <Badge tone={style.tone} dot>
      {style.label}
    </Badge>
  );
}

export function MovementBadge({ type }: { type: string }) {
  const style = MOVEMENT_STYLES[type] ?? { label: type, tone: "slate" as Tone };
  return <Badge tone={style.tone}>{style.label}</Badge>;
}

/** Stock level indicator relative to reorder level. */
export function StockBadge({ onHand, reorderLevel }: { onHand: number; reorderLevel: number }) {
  if (onHand <= 0) return <Badge tone="red" dot>Out of stock</Badge>;
  if (onHand <= reorderLevel) return <Badge tone="amber" dot>Low stock</Badge>;
  return <Badge tone="green" dot>In stock</Badge>;
}

/** Marks purchase orders that the system raised rather than a person. */
export function SourceBadge({ source }: { source?: string | null }) {
  if (source === "auto") return <Badge tone="violet">Auto</Badge>;
  if (source === "planner") return <Badge tone="blue">Planner</Badge>;
  return null;
}
