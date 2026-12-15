"use client";

import { useMemo } from "react";
import { Area, Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { date, num } from "@/lib/format";
import type { ProductForecast } from "@/lib/types";

interface Point {
  date: string;
  actual: number | null;
  stockedOut: number | null;
  forecast: number | null;
  band: [number, number] | null;
}

/**
 * Daily demand history (bars) running into the 30-day forecast (line) with its 80% band.
 * Days the product was out of stock are drawn as short grey stubs: their demand is unknown
 * and they are left out of the forecast, rather than counted as zero sales.
 */
export function ForecastChart({ past, future, unit, height = 260 }: Pick<ProductForecast, "past" | "future"> & { unit?: string | null; height?: number }) {
  const { data, maxValue, todayKey } = useMemo(() => {
    const recent = past.slice(-60);
    const points: Point[] = recent.map((day) => ({
      date: day.date,
      actual: day.demand,
      stockedOut: day.stocked_out ? 1 : null,
      forecast: null,
      band: null,
    }));
    const last = points[points.length - 1];
    // Join the forecast line to the last actual day so the two read as one timeline.
    if (last && last.actual !== null && future.length) last.forecast = last.actual;
    for (const day of future) {
      points.push({ date: day.date, actual: null, stockedOut: null, forecast: day.forecast, band: [day.low, day.high] });
    }
    const maxValue = Math.max(1, ...points.map((p) => Math.max(p.actual ?? 0, p.band?.[1] ?? 0, p.forecast ?? 0)));
    return { data: points, maxValue, todayKey: last?.date };
  }, [past, future]);

  // Stocked-out stubs are a fixed small height on the shared unit axis, not a value.
  const stubHeight = maxValue * 0.06;
  const plotted = data.map((p) => ({ ...p, stockedOut: p.stockedOut ? stubHeight : null }));

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={plotted} margin={{ top: 8, right: 8, left: -8, bottom: 0 }} barCategoryGap={1}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
            tickFormatter={(value: string) => date(value, "d MMM")}
            minTickGap={32}
            dy={6}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--chart-axis)", fontSize: 11 }}
            tickFormatter={(value: number) => num(value, { notation: "compact", maximumFractionDigits: 1 })}
            width={44}
            allowDecimals
          />
          <Tooltip
            cursor={{ stroke: "var(--chart-axis)", strokeWidth: 1, strokeDasharray: "3 3" }}
            content={({ active, payload, label }) => <ForecastTooltip active={active} payload={payload} label={label} unit={unit} />}
          />
          {todayKey && <ReferenceLine x={todayKey} stroke="var(--chart-axis)" strokeDasharray="3 3" label={{ value: "Today", position: "insideTopRight", fill: "var(--chart-axis)", fontSize: 11 }} />}
          <Area dataKey="band" stroke="none" fill="var(--series-2)" fillOpacity={0.14} isAnimationActive={false} activeDot={false} connectNulls={false} />
          <Bar dataKey="actual" fill="var(--series-1)" radius={[3, 3, 0, 0]} maxBarSize={10} isAnimationActive={false} />
          <Bar dataKey="stockedOut" fill="var(--chart-axis)" fillOpacity={0.45} radius={[3, 3, 0, 0]} maxBarSize={10} isAnimationActive={false} />
          <Line
            dataKey="forecast"
            stroke="var(--series-2)"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4.5, strokeWidth: 2, stroke: "var(--surface)", fill: "var(--series-2)" }}
            isAnimationActive={false}
            connectNulls={false}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ForecastLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: "var(--series-1)" }} /> Actual demand
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-4 rounded-full" style={{ background: "var(--series-2)" }} /> Forecast
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-2.5 w-4 rounded-[3px]" style={{ background: "var(--series-2)", opacity: 0.2 }} /> 80% range
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-1.5 w-2.5 rounded-[2px]" style={{ background: "var(--chart-axis)", opacity: 0.6 }} /> Out of stock (left out)
      </span>
    </div>
  );
}

interface TooltipProps {
  active?: boolean;
  payload?: readonly { payload?: Point }[];
  label?: unknown;
  unit?: string | null;
}

function ForecastTooltip({ active, payload, label, unit }: TooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  const amount = (value: number) => `${num(value, { maximumFractionDigits: 1 })}${unit ? ` ${unit}` : ""}`;

  return (
    <div className="min-w-[170px] rounded-xl border border-line bg-surface px-3 py-2.5 text-xs shadow-pop">
      <p className="mb-1.5 font-semibold text-ink">{date(String(label), "EEE, d MMM yyyy")}</p>
      {point.stockedOut !== null ? (
        <p className="text-muted">Out of stock: demand unknown, left out of the forecast</p>
      ) : point.band ? (
        <>
          <Row color="var(--series-2)" label="Forecast" value={amount(point.forecast ?? 0)} />
          <Row label="Likely range" value={`${amount(point.band[0])} – ${amount(point.band[1])}`} />
        </>
      ) : (
        <Row color="var(--series-1)" label="Sold / used" value={amount(point.actual ?? 0)} />
      )}
    </div>
  );
}

function Row({ color, label, value }: { color?: string; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-0.5">
      <span className="flex items-center gap-2 text-muted">
        {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
        {label}
      </span>
      <span className="tabular font-semibold text-ink">{value}</span>
    </div>
  );
}
