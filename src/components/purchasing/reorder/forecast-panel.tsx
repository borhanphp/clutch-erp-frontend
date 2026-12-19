"use client";

import { Info, Trophy } from "lucide-react";
import { date, num, qty } from "@/lib/format";
import type { ForecastMethod, ProductForecast } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { ForecastChart, ForecastLegend } from "@/components/charts/forecast-chart";
import { accuracyTone, BASIS, LEAD_TIME_SOURCE, METHOD, ReorderStatusBadge } from "./labels";

/** Chart, plain-language reasoning and model scores for one product at one branch. */
export function ForecastPanel({ line, serviceLevel, coverDays }: { line: ProductForecast; serviceLevel: number; coverDays: number }) {
  const unit = line.unit;
  const u = (value: number) => qty(Math.round(value * 10) / 10, unit);
  const method = METHOD[line.model.method];
  const candidates = (Object.entries(line.model.candidates) as [ForecastMethod, number][]).sort((a, b) => a[1] - b[1]);
  const afterOrder = line.position + line.suggested_quantity;
  const minimumLotApplies = line.needs_order && line.reorder_quantity > 0 && line.suggested_quantity <= line.reorder_quantity && afterOrder > line.target_level + 0.5;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <ReorderStatusBadge status={line.status} />
        {line.auto_reorder ? <Badge tone="brand">Auto-reorder on</Badge> : <Badge tone="slate">Auto-reorder off</Badge>}
        {line.accuracy !== null && <Badge tone={accuracyTone(line.accuracy)}>{line.accuracy}% weekly accuracy</Badge>}
      </div>

      <div>
        <ForecastChart past={line.past} future={line.future} unit={unit} />
        <div className="mt-2">
          <ForecastLegend />
        </div>
      </div>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-ink">How the order is worked out</h3>
        <dl className="divide-y divide-line rounded-xl border border-line text-sm">
          <Step label="Expected demand" value={`${u(line.daily_demand)} a day`} note={`${u(line.forecast_30)} over the next 30 days`} />
          <Step label="Delivery time" value={`${num(line.lead_time_days, { maximumFractionDigits: 1 })} days`} note={LEAD_TIME_SOURCE[line.lead_time_source]} />
          <Step label="Sold while you wait" value={u(line.lead_time_demand)} note="Forecast demand over the delivery time" />
          <Step
            label="Safety buffer"
            value={u(line.safety_stock)}
            note={`Covers forecast error and late deliveries ${serviceLevel}% of the time`}
          />
          <Step
            label="Reorder point"
            value={u(line.reorder_point)}
            note={`From the ${BASIS[line.reorder_point_basis]}${line.reorder_level > 0 ? ` · your minimum is ${u(line.reorder_level)}` : ""}`}
            strong
          />
          <Step
            label="Stock position"
            value={u(line.position)}
            note={`${u(line.on_hand)} on hand${line.on_order > 0 ? ` + ${u(line.on_order)} on order` : ""}${line.reserved > 0 ? ` − ${u(line.reserved)} held for confirmed orders` : ""}`}
          />
          <Step
            label={line.needs_order ? "Order now" : "Next order"}
            value={line.needs_order ? u(line.suggested_quantity) : line.reorder_date ? date(line.reorder_date, "d MMM") : "Not needed yet"}
            note={
              line.needs_order
                ? minimumLotApplies
                  ? `Your minimum order quantity. Brings stock to ${u(afterOrder)}`
                  : `Brings stock to ${u(afterOrder)}, about ${coverDays} days of sales beyond the reorder point`
                : "When the stock position is expected to reach the reorder point"
            }
            strong
          />
        </dl>
        {line.days_of_cover !== null && (
          <p className="mt-2 text-xs text-muted">
            At the forecast rate, stock on hand lasts about {num(line.days_of_cover, { maximumFractionDigits: 1 })} days
            {line.stockout_date ? ` (until ${date(line.stockout_date, "d MMM")})` : ""}.
          </p>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-semibold text-ink">Forecast model</h3>
        <div className="rounded-xl bg-surface-2 p-3.5 text-sm">
          <p className="font-semibold text-ink">{method.label}</p>
          <p className="mt-0.5 text-xs text-muted">{method.description}</p>
          <p className="mt-2 text-xs text-ink-2">
            Learnt from {line.observations} trading days
            {line.stockout_days > 0 ? `, leaving out ${line.stockout_days} out-of-stock day${line.stockout_days === 1 ? "" : "s"}` : ""}.
            {line.model.zero_demand_share > 0.5 && ` Sells on ${Math.round((1 - line.model.zero_demand_share) * 100)}% of days, so expect lumpy weeks.`}
          </p>
        </div>

        {candidates.length > 0 && (
          <div className="mt-3">
            <p className="mb-1.5 flex items-center gap-1.5 text-xs text-muted">
              <Info className="h-3.5 w-3.5 shrink-0" /> Every model was tested on recent days it hadn’t seen. The long-run average is kept unless another is clearly better.
            </p>
            <ul className="space-y-1">
              {candidates.map(([key, error]) => (
                <li
                  key={key}
                  className={cn("flex items-center justify-between gap-3 rounded-lg px-3 py-1.5 text-sm", key === line.model.method ? "bg-brand/10 font-semibold text-ink" : "text-ink-2")}
                >
                  <span className="flex items-center gap-2">
                    {key === line.model.method && <Trophy className="h-3.5 w-3.5 text-brand" />}
                    {METHOD[key].label}
                  </span>
                  <span className="tabular text-xs">±{num(error, { maximumFractionDigits: 2 })} a day</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

function Step({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 px-3.5 py-2.5", strong && "bg-surface-2")}>
      <div className="min-w-0">
        <dt className={cn("text-ink-2", strong && "font-semibold text-ink")}>{label}</dt>
        {note && <p className="text-xs text-muted">{note}</p>}
      </div>
      <dd className={cn("tabular shrink-0 text-right font-semibold text-ink", strong && "text-base")}>{value}</dd>
    </div>
  );
}
