"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlarmClock, CircleDollarSign, PackageCheck, Plus, Smartphone, Wrench } from "lucide-react";
import { http } from "@/lib/api";
import { date, money } from "@/lib/format";
import { useDebounced, useScopedQuery } from "@/lib/hooks";
import type { Paginated, ServiceJob, ServiceJobSummary } from "@/lib/types";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ServiceStatusBadge } from "@/components/ui/badge";
import { EmptyState, FilterBar, PageHeader, SearchInput, StatCard, Tabs } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { statusCounts } from "@/components/documents/parts";
import { ScanField } from "@/components/ui/scan-field";
import { useOpenScannedJob, useServiceJobScanner } from "@/components/service/job-scanner";
import { useProductScan } from "@/components/catalog/product-scan";

type Status = "all" | "received" | "in_progress" | "ready" | "delivered" | "cancelled";

const TABS: { value: Status; label: string }[] = [
  { value: "all", label: "All" },
  { value: "received", label: "Received" },
  { value: "in_progress", label: "In repair" },
  { value: "ready", label: "Ready" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export default function ServiceJobsPage() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  // Scans open the job they belong to; a product barcode or SKU shows that product instead.
  const productScan = useProductScan();
  useServiceJobScanner(true, productScan.lookup);
  const openScannedJob = useOpenScannedJob(productScan.lookup);

  const { data, isLoading, isFetching } = useScopedQuery(["service-jobs", "list", status, debounced, page], () =>
    http.get<Paginated<ServiceJob> & { counts: unknown; summary: ServiceJobSummary }>("service-jobs", {
      status: status === "all" ? undefined : status,
      search: debounced,
      page,
    }),
  );

  const counts = statusCounts(data?.counts);
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);
  const summary = data?.summary;
  const todayIso = new Date().toISOString().slice(0, 10);

  const columns: Column<ServiceJob>[] = [
    {
      key: "number",
      header: "Job",
      cell: (j) => (
        <div>
          <p className="font-mono text-[13px] font-semibold text-ink">{j.number}</p>
          <p className="text-[11px] text-muted">{date(j.received_date)}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (j) => (
        <div>
          <p className="font-medium text-ink">{j.customer_name}</p>
          <p className="text-[11px] text-muted">{j.customer_phone}</p>
        </div>
      ),
    },
    {
      key: "device",
      header: "Device",
      cell: (j) => (
        <div className="max-w-65">
          <p className="truncate font-medium text-ink">{[j.device_brand, j.device_model].filter(Boolean).join(" ")}</p>
          <p className="truncate text-[11px] text-muted" title={j.problem}>
            {j.imei_1 ? <span className="font-mono">{j.imei_1} · </span> : null}
            {j.problem}
          </p>
        </div>
      ),
    },
    {
      key: "due",
      header: "Est. delivery",
      cell: (j) => {
        const overdue = ["received", "in_progress"].includes(j.status) && j.estimated_delivery_date !== null && j.estimated_delivery_date < todayIso;
        return (
          <span className={overdue ? "font-semibold whitespace-nowrap text-red-600 dark:text-red-400" : "whitespace-nowrap text-ink-2"}>
            {date(j.estimated_delivery_date)}
          </span>
        );
      },
    },
    {
      key: "amount",
      header: "Bill",
      align: "right",
      cell: (j) =>
        j.total > 0 ? (
          <span className="tabular font-semibold text-ink">{money(j.total)}</span>
        ) : j.estimated_cost !== null ? (
          <span className="tabular text-muted">~{money(j.estimated_cost)}</span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "balance",
      header: "Due",
      align: "right",
      cell: (j) => (
        <div className={j.balance_due > 0 ? "tabular font-semibold text-amber-600 dark:text-amber-400" : "tabular text-muted"}>
          {j.balance_due > 0 ? money(j.balance_due) : j.credit_due > 0 ? null : "—"}
          {j.credit_due > 0 && <span className="text-xs font-semibold text-red-600 dark:text-red-400">Give back {money(j.credit_due)}</span>}
        </div>
      ),
    },
    { key: "status", header: "Status", cell: (j) => <ServiceStatusBadge status={j.status} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Service jobs"
        description="Receive devices for repair, track them on the bench, and hand them back with a receipt."
        breadcrumbs={[{ label: "Service" }, { label: "Service jobs" }]}
        actions={
          <>
            <ScanField onScan={(code) => productScan.lookup(code)} placeholder="Scan product barcode…" className="w-full sm:w-64" />
            <ScanField onScan={openScannedJob} placeholder="Scan job slip / tag…" className="w-full sm:w-60" />
            <ButtonLink href="/service/jobs/new" icon={<Plus className="h-4 w-4" />}>
              Receive device
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="On the bench"
          value={(counts.received ?? 0) + (counts.in_progress ?? 0)}
          icon={<Wrench className="h-4.5 w-4.5" />}
          hint={summary?.overdue ? `${summary.overdue} past due date` : "None overdue"}
          loading={isLoading}
        />
        <StatCard
          label="Ready for pickup"
          value={counts.ready ?? 0}
          icon={<PackageCheck className="h-4.5 w-4.5" />}
          tone="violet"
          hint="Call the customer"
          loading={isLoading}
        />
        <StatCard
          label="Delivered this month"
          value={money(summary?.revenue_this_month ?? 0)}
          icon={<CircleDollarSign className="h-4.5 w-4.5" />}
          tone="green"
          hint={`${summary?.delivered_this_month ?? 0} jobs, before tax`}
          loading={isLoading}
        />
        <StatCard
          label="Unpaid balances"
          value={money(summary?.balance_outstanding ?? 0)}
          icon={<AlarmClock className="h-4.5 w-4.5" />}
          tone="amber"
          hint={summary?.credit_outstanding ? `${money(summary.credit_outstanding)} to give back to customers` : "On delivered jobs"}
          loading={isLoading}
        />
      </div>

      <Card>
        <FilterBar>
          <Tabs<Status>
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            tabs={TABS.map((tab) => ({ ...tab, count: tab.value === "all" ? total : (counts[tab.value] ?? 0) }))}
          />
          <div className="flex-1" />
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search job no., name, mobile, IMEI or model…"
            className="w-full lg:w-80"
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading || isFetching}
          rowKey={(j) => j.id}
          onRowClick={(j) => router.push(`/service/jobs/view?id=${j.id}`)}
          empty={
            total === 0 && !debounced ? (
              <EmptyState
                icon={<Smartphone className="h-6 w-6" />}
                title="No service jobs yet"
                description="When a customer brings in a phone, receive it here and print the receiving copy."
                action={
                  <ButtonLink href="/service/jobs/new" icon={<Plus className="h-4 w-4" />}>
                    Receive device
                  </ButtonLink>
                }
              />
            ) : undefined
          }
          footer={<Pagination page={data} onChange={setPage} />}
        />
      </Card>
      {productScan.modal}
    </div>
  );
}
