"use client";

import { useMemo, useState } from "react";
import { eachDayOfInterval, format, parseISO } from "date-fns";
import { http } from "@/lib/api";
import { money, num, qty } from "@/lib/format";
import { useScopedQuery } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { MovementBadge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/misc";
import { DataTable, type Column } from "@/components/ui/table";
import { TrendChart } from "@/components/charts/trend-chart";
import { DateRangePicker, ExportButton, lastDays, LegendTotal, rangeLabel, type DateRange } from "./shared";

interface TypeRow {
  type: string;
  entries: number;
  quantity: number;
  value: number;
}

interface MovementsPayload {
  from: string;
  to: string;
  by_type: TypeRow[];
  by_day: { day: string; value_in: number; value_out: number }[];
}

const TYPE_ORDER = ["opening", "purchase", "transfer_in", "adjustment", "transfer_out", "sale", "return", "service"];

export function StockFlowReport() {
  const [range, setRange] = useState<DateRange>(() => lastDays(30));
  const { data, isLoading } = useScopedQuery(["reports", "movements", range.from, range.to], () =>
    http.get<MovementsPayload>("reports/movements", { date_from: range.from, date_to: range.to }),
  );

  const series = useMemo(() => {
    if (!data) return [];
    const byDay = new Map(data.by_day.map((d) => [String(d.day).slice(0, 10), d]));
    return eachDayOfInterval({ start: parseISO(data.from), end: parseISO(data.to) }).map((day) => {
      const key = format(day, "yyyy-MM-dd");
      const row = byDay.get(key);
      return { date: key, value_in: Number(row?.value_in ?? 0), value_out: Number(row?.value_out ?? 0) };
    });
  }, [data]);

  const totalIn = series.reduce((sum, d) => sum + d.value_in, 0);
  const totalOut = series.reduce((sum, d) => sum + d.value_out, 0);
  const types = [...(data?.by_type ?? [])].sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type));
  const netValue = types.reduce((sum, t) => sum + Number(t.value), 0);

  const columns: Column<TypeRow>[] = [
    { key: "type", header: "Movement type", cell: (row) => <MovementBadge type={row.type} /> },
    { key: "entries", header: "Entries", align: "right", cell: (row) => <span className="tabular">{num(row.entries)}</span> },
    { key: "qty", header: "Net quantity", align: "right", cell: (row) => <Signed value={Number(row.quantity)} text={qty(row.quantity)} /> },
    { key: "value", header: "Net value", align: "right", cell: (row) => <Signed value={Number(row.value)} text={money(row.value)} bold /> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Ledger activity, <span className="font-medium text-ink">{rangeLabel(range)}</span>
        </p>
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      <Card>
        <CardHeader
          title="Stock in vs stock out"
          description="Value of goods entering and leaving inventory per day, at cost"
          action={
            <div className="flex gap-5 text-right">
              <LegendTotal color="var(--series-1)" label="Stock in" value={money(totalIn, { compact: true })} />
              <LegendTotal color="var(--series-2)" label="Stock out" value={money(totalOut, { compact: true })} />
            </div>
          }
        />
        <CardBody>
          {isLoading && !data ? (
            <Skeleton className="h-[300px] w-full rounded-xl" />
          ) : (
            <TrendChart
              data={series}
              height={300}
              series={[
                { key: "value_in", label: "Stock in", color: "var(--series-1)" },
                { key: "value_out", label: "Stock out", color: "var(--series-2)" },
              ]}
            />
          )}
        </CardBody>
      </Card>

      <Card className="overflow-hidden">
        <CardHeader
          title="By movement type"
          description="Signed totals: positive adds stock, negative removes it"
          action={
            <ExportButton
              filename={`stock-flow-${range.from}-${range.to}.csv`}
              rows={types.map((t) => ({ type: t.type, entries: t.entries, quantity: t.quantity, value: Number(t.value).toFixed(2) }))}
            />
          }
        />
        <DataTable
          columns={columns}
          rows={types}
          loading={isLoading}
          rowKey={(row) => row.type}
          footer={
            types.length > 0 && (
              <div className="flex items-center justify-between border-t border-line bg-surface-2/70 px-5 py-3 text-sm">
                <span className="text-muted">Net change in inventory value</span>
                <Signed value={netValue} text={money(netValue)} bold />
              </div>
            )
          }
        />
      </Card>
    </div>
  );
}

function Signed({ value, text, bold }: { value: number; text: string; bold?: boolean }) {
  return (
    <span
      className={cn(
        "tabular",
        bold && "font-semibold",
        value > 0 ? "text-emerald-600 dark:text-emerald-400" : value < 0 ? "text-red-600 dark:text-red-400" : "text-muted",
      )}
    >
      {value > 0 ? "+" : ""}
      {text}
    </span>
  );
}
