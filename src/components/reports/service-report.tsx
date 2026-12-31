"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { eachDayOfInterval, format, parseISO } from "date-fns";
import { AlarmClock, CircleDollarSign, Inbox, PackageCheck, Timer, TrendingUp, Wallet, Wrench } from "lucide-react";
import { http } from "@/lib/api";
import { date, money, num, percent, qty } from "@/lib/format";
import { useScopedQuery } from "@/lib/hooks";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Skeleton, StatCard } from "@/components/ui/misc";
import { DataTable, type Column } from "@/components/ui/table";
import { TrendChart } from "@/components/charts/trend-chart";
import { MeterList } from "@/components/charts/meter-list";
import { DateRangePicker, ExportButton, lastDays, LegendTotal, MarginBar, rangeLabel, type DateRange } from "./shared";

interface DeliveredJob {
  id: number;
  number: string;
  customer_name: string;
  customer_phone: string;
  device_brand: string;
  device_model: string | null;
  received_date: string;
  delivered_at: string;
  service_charge: number;
  parts_total: number;
  discount: number;
  tax_total: number;
  total: number;
  cost_total: number;
  profit: number;
  balance_due: number;
  turnaround_days: number;
}

interface UnpaidJob {
  id: number;
  number: string;
  customer_name: string;
  customer_phone: string;
  device_brand: string;
  device_model: string | null;
  delivered_at: string;
  total: number;
  balance_due: number;
}

interface PartUsed {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  revenue: number;
  cost: number;
}

interface ServicePayload {
  from: string;
  to: string;
  totals: {
    received: number;
    cancelled: number;
    delivered: number;
    revenue: number;
    tax: number;
    service_charges: number;
    parts_revenue: number;
    discounts: number;
    parts_cost: number;
    profit: number;
    margin: number | null;
    collected: number;
    average_turnaround_days: number | null;
  };
  open: { received: number; in_progress: number; ready: number; overdue: number; unpaid_balances: number };
  by_day: { day: string; jobs: number; revenue: number; profit: number }[];
  by_brand: { brand: string; jobs: number; revenue: number }[];
  parts_used: PartUsed[];
  delivered_jobs: DeliveredJob[];
  unpaid_jobs: UnpaidJob[];
}

const device = (job: { device_brand: string; device_model: string | null }) => [job.device_brand, job.device_model].filter(Boolean).join(" ");

export function ServiceReport() {
  const router = useRouter();
  const [range, setRange] = useState<DateRange>(() => lastDays(30));
  const { data, isLoading } = useScopedQuery(["reports", "service-jobs", range.from, range.to], () =>
    http.get<ServicePayload>("reports/service-jobs", { date_from: range.from, date_to: range.to }),
  );
  const t = data?.totals;
  const open = data?.open;

  // One point per day so quiet days read as zero rather than being skipped.
  const series = useMemo(() => {
    if (!data) return [];
    const byDay = new Map(data.by_day.map((d) => [String(d.day).slice(0, 10), d]));
    return eachDayOfInterval({ start: parseISO(data.from), end: parseISO(data.to) }).map((day) => {
      const key = format(day, "yyyy-MM-dd");
      const row = byDay.get(key);
      return { date: key, revenue: Number(row?.revenue ?? 0), profit: Number(row?.profit ?? 0) };
    });
  }, [data]);

  const viewJob = (id: number) => router.push(`/service/jobs/view?id=${id}`);

  const deliveredColumns: Column<DeliveredJob>[] = [
    {
      key: "job",
      header: "Job",
      cell: (j) => (
        <span>
          <span className="block font-mono text-[13px] font-semibold">{j.number}</span>
          <span className="block text-[11px] text-muted">{date(j.delivered_at)}</span>
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (j) => (
        <span>
          <span className="block font-medium">{j.customer_name}</span>
          <span className="block text-[11px] text-muted">{j.customer_phone}</span>
        </span>
      ),
    },
    { key: "device", header: "Device", cell: (j) => <span className="text-ink-2">{device(j)}</span> },
    { key: "service", header: "Service", align: "right", cell: (j) => <span className="tabular text-ink-2">{money(j.service_charge)}</span> },
    { key: "parts", header: "Parts", align: "right", cell: (j) => <span className="tabular text-ink-2">{money(j.parts_total)}</span> },
    { key: "total", header: "Total", align: "right", cell: (j) => <span className="tabular font-semibold">{money(j.total)}</span> },
    { key: "margin", header: "Margin", align: "right", cell: (j) => <MarginBar revenue={j.total - j.tax_total} cost={j.cost_total} /> },
    { key: "days", header: "Days", align: "right", cell: (j) => <span className="tabular text-ink-2">{num(j.turnaround_days)}</span> },
  ];

  const partColumns: Column<PartUsed>[] = [
    {
      key: "part",
      header: "Part",
      cell: (p) => (
        <span>
          <span className="block font-medium">{p.name}</span>
          <span className="block font-mono text-[11px] text-muted">{p.sku}</span>
        </span>
      ),
    },
    { key: "qty", header: "Used", align: "right", cell: (p) => <span className="tabular">{qty(p.quantity)}</span> },
    { key: "revenue", header: "Charged", align: "right", cell: (p) => <span className="tabular font-semibold">{money(p.revenue)}</span> },
    { key: "cost", header: "Cost", align: "right", cell: (p) => <span className="tabular text-muted">{money(p.cost)}</span> },
    { key: "margin", header: "Margin", align: "right", cell: (p) => <MarginBar revenue={p.revenue} cost={p.cost} /> },
  ];

  const unpaidColumns: Column<UnpaidJob>[] = [
    { key: "job", header: "Job", cell: (j) => <span className="font-mono text-[13px] font-semibold">{j.number}</span> },
    {
      key: "customer",
      header: "Customer",
      cell: (j) => (
        <span>
          <span className="block font-medium">{j.customer_name}</span>
          <a href={`tel:${j.customer_phone}`} onClick={(e) => e.stopPropagation()} className="block text-[11px] text-brand hover:underline">
            {j.customer_phone}
          </a>
        </span>
      ),
    },
    { key: "device", header: "Device", cell: (j) => <span className="text-ink-2">{device(j)}</span> },
    { key: "delivered", header: "Delivered", cell: (j) => <span className="whitespace-nowrap text-ink-2">{date(j.delivered_at)}</span> },
    { key: "total", header: "Bill", align: "right", cell: (j) => <span className="tabular text-ink-2">{money(j.total)}</span> },
    { key: "due", header: "Still owed", align: "right", cell: (j) => <span className="tabular font-semibold text-amber-600 dark:text-amber-400">{money(j.balance_due)}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Repair work, <span className="font-medium text-ink">{rangeLabel(range)}</span>
        </p>
        <DateRangePicker value={range} onChange={setRange} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Repair income" value={money(t?.revenue)} icon={<CircleDollarSign className="h-[18px] w-[18px]" />} tone="brand" loading={isLoading} hint={`${num(t?.delivered ?? 0)} jobs delivered${t?.tax ? `, excluding ${money(t.tax)} tax` : ""}`} />
        <StatCard label="Profit after parts" value={money(t?.profit)} icon={<TrendingUp className="h-[18px] w-[18px]" />} tone="green" loading={isLoading} hint={t?.margin !== null && t?.margin !== undefined ? `${percent(t.margin)} margin` : "No deliveries yet"} />
        <StatCard label="Cash collected" value={money(t?.collected)} icon={<Wallet className="h-[18px] w-[18px]" />} tone="violet" loading={isLoading} hint="Advances + payments at pickup − refunds" />
        <StatCard label="Devices received" value={num(t?.received ?? 0)} icon={<Inbox className="h-[18px] w-[18px]" />} tone="blue" loading={isLoading} hint={t?.cancelled ? `${t.cancelled} cancelled` : "None cancelled"} />
        <StatCard
          label="Average turnaround"
          value={t?.average_turnaround_days !== null && t?.average_turnaround_days !== undefined ? `${num(t.average_turnaround_days)} days` : "—"}
          icon={<Timer className="h-[18px] w-[18px]" />}
          tone="slate"
          loading={isLoading}
          hint="Received to delivered"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="Repair income by day"
            description="Bills of delivered jobs before tax, and what is left after the cost of parts"
            action={
              <div className="flex gap-5 text-right">
                <LegendTotal color="var(--series-1)" label="Income" value={money(t?.revenue ?? 0, { compact: true })} />
                <LegendTotal color="var(--series-2)" label="Profit" value={money(t?.profit ?? 0, { compact: true })} />
              </div>
            }
          />
          <CardBody>
            {isLoading && !data ? (
              <Skeleton className="h-[280px] w-full rounded-xl" />
            ) : (
              <TrendChart
                data={series}
                height={280}
                series={[
                  { key: "revenue", label: "Income", color: "var(--series-1)" },
                  { key: "profit", label: "Profit", color: "var(--series-2)" },
                ]}
              />
            )}
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Right now" description="Open jobs, regardless of dates" icon={<Wrench className="h-[18px] w-[18px]" />} />
            <CardBody className="space-y-1 pt-0 text-sm">
              <NowLine label="Waiting to start" value={open?.received} />
              <NowLine label="In repair" value={open?.in_progress} />
              <NowLine label="Past estimated delivery" value={open?.overdue} warn icon={<AlarmClock className="h-3.5 w-3.5" />} />
              <NowLine label="Ready for pickup" value={open?.ready} icon={<PackageCheck className="h-3.5 w-3.5" />} />
              <div className="flex items-center justify-between border-t border-line pt-2.5">
                <span className="text-muted">Unpaid balances</span>
                <span className={open?.unpaid_balances ? "tabular font-semibold text-amber-600 dark:text-amber-400" : "tabular font-semibold text-ink"}>{money(open?.unpaid_balances ?? 0)}</span>
              </div>
              <Link href="/service/jobs" className="block pt-1 text-xs font-semibold text-brand hover:underline">
                Open service jobs →
              </Link>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Income mix" description={t && t.discounts > 0 ? `Before ${money(t.discounts)} of discounts` : "Delivered jobs"} />
            <CardBody className="pt-0">
              <MeterList
                emptyText="No delivered jobs in this period."
                rows={[
                  { id: "service", label: "Service charges", sublabel: "Labour", value: t?.service_charges ?? 0, display: money(t?.service_charges ?? 0) },
                  { id: "parts", label: "Parts fitted", sublabel: `Cost ${money(t?.parts_cost ?? 0)}`, value: t?.parts_revenue ?? 0, display: money(t?.parts_revenue ?? 0) },
                ]}
              />
            </CardBody>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="By brand" description="Devices received in this period" />
          <CardBody className="pt-0">
            <MeterList
              emptyText="No devices received in this period."
              rows={(data?.by_brand ?? []).map((b) => ({
                id: b.brand,
                label: b.brand,
                sublabel: b.revenue > 0 ? `${money(b.revenue)} delivered` : undefined,
                value: b.jobs,
                display: `${num(b.jobs)} job${b.jobs === 1 ? "" : "s"}`,
              }))}
            />
          </CardBody>
        </Card>

        <Card className="overflow-hidden xl:col-span-2">
          <CardHeader
            title="Parts used"
            description="Taken from stock for jobs completed in this period"
            action={
              <ExportButton
                filename={`service-parts-${range.from}-${range.to}.csv`}
                rows={(data?.parts_used ?? []).map((p) => ({
                  sku: p.sku,
                  part: p.name,
                  quantity: p.quantity,
                  charged: Number(p.revenue).toFixed(2),
                  cost: Number(p.cost).toFixed(2),
                  profit: (Number(p.revenue) - Number(p.cost)).toFixed(2),
                }))}
              />
            }
          />
          <DataTable columns={partColumns} rows={data?.parts_used} loading={isLoading} rowKey={(p) => p.id} dense />
        </Card>
      </div>

      {(data?.unpaid_jobs.length ?? 0) > 0 && (
        <Card className="overflow-hidden">
          <CardHeader
            title="Unpaid balances"
            description="Delivered jobs where the customer still owes money"
            icon={<AlarmClock className="h-[18px] w-[18px]" />}
            action={
              <ExportButton
                filename="service-unpaid-balances.csv"
                rows={(data?.unpaid_jobs ?? []).map((j) => ({
                  job: j.number,
                  customer: j.customer_name,
                  mobile: j.customer_phone,
                  device: device(j),
                  delivered: date(j.delivered_at),
                  bill: Number(j.total).toFixed(2),
                  owed: Number(j.balance_due).toFixed(2),
                }))}
              />
            }
          />
          <DataTable columns={unpaidColumns} rows={data?.unpaid_jobs} loading={isLoading} rowKey={(j) => j.id} onRowClick={(j) => viewJob(j.id)} dense />
        </Card>
      )}

      <Card className="overflow-hidden">
        <CardHeader
          title="Delivered jobs"
          description="Every job handed back in this period"
          action={
            <ExportButton
              filename={`service-jobs-${range.from}-${range.to}.csv`}
              rows={(data?.delivered_jobs ?? []).map((j) => ({
                job: j.number,
                received: j.received_date,
                delivered: date(j.delivered_at),
                customer: j.customer_name,
                mobile: j.customer_phone,
                device: device(j),
                service_charge: Number(j.service_charge).toFixed(2),
                parts: Number(j.parts_total).toFixed(2),
                discount: Number(j.discount).toFixed(2),
                total: Number(j.total).toFixed(2),
                parts_cost: Number(j.cost_total).toFixed(2),
                profit: Number(j.profit).toFixed(2),
                still_owed: Number(j.balance_due).toFixed(2),
                days: j.turnaround_days,
              }))}
            />
          }
        />
        <DataTable columns={deliveredColumns} rows={data?.delivered_jobs} loading={isLoading} rowKey={(j) => j.id} onRowClick={(j) => viewJob(j.id)} dense />
      </Card>
    </div>
  );
}

function NowLine({ label, value, warn, icon }: { label: string; value: number | undefined; warn?: boolean; icon?: React.ReactNode }) {
  const highlight = warn && (value ?? 0) > 0;
  return (
    <div className="flex items-center justify-between py-1">
      <span className="flex items-center gap-1.5 text-muted">
        {icon}
        {label}
      </span>
      <span className={highlight ? "tabular font-semibold text-red-600 dark:text-red-400" : "tabular font-semibold text-ink"}>{num(value ?? 0)}</span>
    </div>
  );
}
