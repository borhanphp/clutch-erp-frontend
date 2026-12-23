"use client";

import { useState } from "react";
import Link from "next/link";
import { HandCoins, Users } from "lucide-react";
import { http } from "@/lib/api";
import { ago, date, money } from "@/lib/format";
import { useDebounced, useScopedQuery, useTransientState } from "@/lib/hooks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, FilterBar, PageHeader, SearchInput, StatCard } from "@/components/ui/misc";
import { DataTable, type Column } from "@/components/ui/table";
import { ACCOUNTS_KEY, ReceiveDueModal } from "@/components/accounts/shared";
import type { DuesPayload, Receivable } from "@/components/accounts/types";

const href = (row: Receivable) => (row.type === "sales_order" ? `/sales/orders/${row.id}` : `/service/jobs/view?id=${row.id}`);

export default function ReceivablesPage() {
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const [receiving, setReceiving] = useTransientState<Receivable | null>(null);
  const { data, isLoading, isFetching } = useScopedQuery([...ACCOUNTS_KEY, "receivables", debounced], () =>
    http.get<DuesPayload<Receivable>>("accounts/receivables", { search: debounced }),
  );

  const columns: Column<Receivable>[] = [
    {
      key: "bill",
      header: "Bill",
      cell: (r) => (
        <span className="block">
          <Link href={href(r)} onClick={(e) => e.stopPropagation()} className="font-mono text-xs font-semibold text-brand hover:underline">
            {r.number}
          </Link>
          <span className="mt-0.5 block">
            <Badge tone={r.type === "sales_order" ? "blue" : "violet"}>{r.type === "sales_order" ? "Sale" : "Repair"}</Badge>
          </span>
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (r) => (
        <span className="block min-w-0">
          <span className="block font-medium text-ink">{r.customer_name}</span>
          <span className="block text-xs text-muted">{r.customer_phone ?? r.branch_name}</span>
        </span>
      ),
    },
    {
      key: "date",
      header: "Billed",
      cell: (r) => (
        <span className="block whitespace-nowrap">
          <span className="block text-ink-2">{date(r.billed_at)}</span>
          <span className="block text-xs text-muted">{ago(r.billed_at)}</span>
        </span>
      ),
      hideOnMobile: true,
    },
    { key: "total", header: "Bill total", align: "right", cell: (r) => <span className="tabular text-ink-2">{money(r.total)}</span>, hideOnMobile: true },
    { key: "paid", header: "Paid", align: "right", cell: (r) => <span className="tabular text-ink-2">{money(r.paid)}</span>, hideOnMobile: true },
    { key: "due", header: "Owed", align: "right", cell: (r) => <span className="tabular font-bold text-amber-700 dark:text-amber-400">{money(r.due)}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      actions: true,
      cell: (r) => (
        <Button size="sm" onClick={(e) => (e.stopPropagation(), setReceiving(r))}>
          Receive
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Customer dues"
        description="Sales and repairs that are not fully paid. Receive a payment and it goes into the right cash, bank or mobile banking account."
        breadcrumbs={[{ label: "Accounts" }, { label: "Customer dues" }]}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        <StatCard
          label="Customers owe you"
          value={money(data?.total ?? 0)}
          icon={<HandCoins className="h-[18px] w-[18px]" />}
          tone="amber"
          loading={isLoading}
        />
        <StatCard label="Unpaid bills" value={String(data?.rows.length ?? 0)} icon={<HandCoins className="h-[18px] w-[18px]" />} loading={isLoading} />
        <StatCard
          label="Customers"
          value={String(data?.by_customer?.length ?? 0)}
          icon={<Users className="h-[18px] w-[18px]" />}
          tone="blue"
          loading={isLoading}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <Card className="min-w-0">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search bill no., customer or phone…" className="lg:w-80" />
          </FilterBar>
          <DataTable
            columns={columns}
            rows={data?.rows}
            loading={isLoading || isFetching}
            rowKey={(r) => `${r.type}-${r.id}`}
            onRowClick={setReceiving}
            empty={
              <EmptyState
                icon={<HandCoins className="h-6 w-6" />}
                title="Nobody owes you anything"
                description="Bills left partly paid at the till, on orders or on repairs show up here."
              />
            }
          />
        </Card>
        <Card className="h-fit">
          <CardHeader title="Top customers" description="Who owes the most" />
          <CardBody className="space-y-2.5">
            {data?.by_customer?.slice(0, 10).map((customer) => (
              <div key={customer.name} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{customer.name}</span>
                  <span className="block text-xs text-muted">
                    {customer.count} bill{customer.count === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="tabular font-semibold">{money(customer.due)}</span>
              </div>
            ))}
            {!data?.by_customer?.length && <p className="text-sm text-muted">No dues.</p>}
          </CardBody>
        </Card>
      </div>
      <ReceiveDueModal row={receiving} onClose={() => setReceiving(null)} />
    </div>
  );
}
