"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { date, money } from "@/lib/format";

export interface TrendSeries {
  key: string;
  label: string;
  /** CSS colour, normally a chart role variable such as var(--series-1). */
  color: string;
}

interface TrendChartProps {
  data: Record<string, string | number>[];
  series: TrendSeries[];
  xKey?: string;
  height?: number;
  format?: (value: number) => string;
}

/**
 * Time series on one money axis: 2px lines, faint area fill, crosshair tooltip.
 * The caller renders the legend (with totals) so identity never relies on colour alone.
 */
export function TrendChart({ data, series, xKey = "date", height = 280, format = (v) => money(v, { compact: true }) }: TrendChartProps) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.18} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis
            dataKey={xKey}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
            tickFormatter={(value: string) => date(value, "d MMM")}
            minTickGap={28}
            dy={6}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
            tickFormatter={(value: number) => format(value)}
            width={56}
          />
          <Tooltip
            cursor={{ stroke: "var(--chart-axis)", strokeWidth: 1, strokeDasharray: "3 3" }}
            content={({ active, payload, label }) => <TrendTooltip active={active} payload={payload} label={label} series={series} />}
          />
          {series.map((s) => (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              fill={`url(#fill-${s.key})`}
              dot={false}
              activeDot={{ r: 4.5, strokeWidth: 2, stroke: "var(--surface)", fill: s.color }}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

interface TrendTooltipProps {
  active?: boolean;
  payload?: readonly { dataKey?: unknown; value?: unknown }[];
  label?: unknown;
  series: TrendSeries[];
}

function TrendTooltip({ active, payload, label, series }: TrendTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[180px] rounded-xl border border-line bg-surface px-3 py-2.5 text-xs shadow-pop">
      <p className="mb-1.5 font-semibold text-ink">{date(String(label), "EEE, d MMM yyyy")}</p>
      {series.map((s) => {
        const item = payload.find((p) => p.dataKey === s.key);
        return (
          <div key={s.key} className="flex items-center justify-between gap-4 py-0.5">
            <span className="flex items-center gap-2 text-muted">
              <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="tabular font-semibold text-ink">{money(Number(item?.value ?? 0))}</span>
          </div>
        );
      })}
    </div>
  );
}
