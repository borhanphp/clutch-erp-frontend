import { AlertOctagon, CircleCheck, Clock, PackageX, ShoppingCart } from "lucide-react";
import type { ReactNode } from "react";
import type { ForecastMethod, ReorderLine, ReorderStatus } from "@/lib/types";
import type { Tone } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export const STATUS: Record<ReorderStatus, { label: string; tone: Tone; icon: ReactNode; hint: string }> = {
  out: { label: "Out of stock", tone: "red", icon: <PackageX className="h-3 w-3" />, hint: "Nothing left to sell" },
  urgent: { label: "Urgent", tone: "red", icon: <AlertOctagon className="h-3 w-3" />, hint: "Will run out before a new delivery can arrive" },
  reorder: { label: "Reorder now", tone: "amber", icon: <ShoppingCart className="h-3 w-3" />, hint: "At or below the reorder point" },
  soon: { label: "Within a week", tone: "blue", icon: <Clock className="h-3 w-3" />, hint: "Expected to hit the reorder point within 7 days" },
  ok: { label: "Healthy", tone: "green", icon: <CircleCheck className="h-3 w-3" />, hint: "Enough stock for now" },
};

/** Status badges carry an icon and a word, never colour alone. */
export function ReorderStatusBadge({ status }: { status: ReorderStatus }) {
  const style = STATUS[status];
  return (
    <Badge tone={style.tone}>
      <span className="inline-flex items-center gap-1" title={style.hint}>
        {style.icon}
        {style.label}
      </span>
    </Badge>
  );
}

export const METHOD: Record<ForecastMethod, { label: string; description: string }> = {
  long_run_average: {
    label: "Long-run average",
    description: "Average of every trading day on record. Used unless another model proves clearly more accurate, so random ups and downs are not chased.",
  },
  moving_average: { label: "Recent average", description: "Average of the last 4–8 weeks. Wins when demand has settled at a new level." },
  exponential_smoothing: {
    label: "Exponential smoothing",
    description: "Weighted average that leans on recent days. Wins when the demand level drifts over time.",
  },
  damped_trend: { label: "Damped trend", description: "Follows a rising or falling trend, flattening it out further ahead so it never runs away." },
  intermittent: {
    label: "Intermittent (Croston)",
    description: "Built for slow, lumpy movers such as spare parts: forecasts order size and the gap between orders separately.",
  },
  weekday_seasonal: { label: "Weekday pattern", description: "Learns which days of the week are busy (e.g. weekends) and forecasts each day accordingly." },
  insufficient_data: {
    label: "Not enough history",
    description: "Fewer than 14 trading days on record. The product's own reorder level is used until more sales come in.",
  },
};

export const LEAD_TIME_SOURCE: Record<ReorderLine["lead_time_source"], string> = {
  product: "set on the product",
  measured: "measured from past deliveries",
  supplier: "supplier's usual lead time",
  default: "default (no supplier set)",
};

export const BASIS: Record<ReorderLine["reorder_point_basis"], string> = {
  forecast: "forecast",
  reorder_level: "your reorder level",
  early_estimate: "early estimate",
};

export function accuracyTone(accuracy: number | null): Tone {
  if (accuracy === null) return "slate";
  if (accuracy >= 75) return "green";
  if (accuracy >= 50) return "amber";
  return "slate";
}
