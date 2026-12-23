"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, ClipboardList, Truck } from "lucide-react";
import { http } from "@/lib/api";
import { date, money } from "@/lib/format";
import { useDebounced, useScopedQuery, useTransientState } from "@/lib/hooks";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, FilterBar, PageHeader, SearchInput, StatCard } from "@/components/ui/misc";
import { DataTable, type Column } from "@/components/ui/table";
import { ACCOUNTS_KEY, PaySupplierModal } from "@/components/accounts/shared";
import type { DuesPayload, Payable } from "@/components/accounts/types";

export default function PayablesPage() {
  const [search, setSearch] = useState("");
  const debounced = useDebounced(search);
  const [paying, setPaying] = useTransientState<Payable | null>(null);
  const { data, isLoading, isFetching } = useScopedQuery([...ACCOUNTS_KEY, "payables", debounced], () =>
    http.get<DuesPayload<Payable>>("accounts/payables", { search: debounced }),
  );

  const columns: Column<Payable>[] = [
    {
      key: "order",
      header: "Purchase order",
      cell: (p) => (
        <span className="block">
          <Link href={`/purchasing/orders/${p.id}`} onClick={(e) => e.stopPropagation()} className="font-mono text-xs font-semibold text-brand hover:underline">
            {p.number}
          </Link>
          <span className="mt-0.5 block">
            <StatusBadge status={p.status} />
          </span>
        </span>
      ),
    },
    {
      key: "supplier",
      header: "Supplier",
      cell: (p) => (
        <span className="block min-w-0">
          <span className="block font-medium text-ink">{p.supplier_name}</span>
          <span className="block text-xs text-muted">{[p.supplier_reference, p.branch_name].filter(Boolean).join(" · ")}</span>
        </span>
      ),
    },
    { key: "date", header: "Ordered", cell: (p) => <span className="whitespace-nowrap text-ink-2">{date(p.order_date)}</span>, hideOnMobile: true },
    { key: "total", header: "Order total", align: "right", cell: (p) => <span className="tabular text-ink-2">{money(p.total)}</span>, hideOnMobile: true },
    { key: "paid", header: "Paid", align: "right", cell: (p) => <span className="tabular text-ink-2">{money(p.paid)}</span>, hideOnMobile: true },
    { key: "due", header: "You owe", align: "right", cell: (p) => <span className="tabular font-bold text-red-600 dark:text-red-400">{money(p.due)}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      actions: true,
      cell: (p) => (
        <Button size="sm" onClick={(e) => (e.stopPropagation(), setPaying(p))}>
          Pay
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Supplier dues"
        description="Purchase orders you have placed but not fully paid for. Pay a supplier and the money comes out of the account you choose."
        breadcrumbs={[{ label: "Accounts" }, { label: "Supplier dues" }]}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        <StatCard label="You owe suppliers" value={money(data?.total ?? 0)} icon={<Truck className="h-[18px] w-[18px]" />} tone="red" loading={isLoading} />
        <StatCard label="Unpaid orders" value={String(data?.rows.length ?? 0)} icon={<ClipboardList className="h-[18px] w-[18px]" />} loading={isLoading} />
        <StatCard
          label="Suppliers"
          value={String(data?.by_supplier?.length ?? 0)}
          icon={<Building2 className="h-[18px] w-[18px]" />}
          tone="blue"
          loading={isLoading}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <Card className="min-w-0">
          <FilterBar>
            <SearchInput value={search} onChange={setSearch} placeholder="Search PO no., supplier or their invoice…" className="lg:w-80" />
          </FilterBar>
          <DataTable
            columns={columns}
            rows={data?.rows}
            loading={isLoading || isFetching}
            rowKey={(p) => p.id}
            onRowClick={setPaying}
            empty={
              <EmptyState
                icon={<Truck className="h-6 w-6" />}
                title="You don't owe any supplier"
                description="Purchase orders appear here once they are ordered, until they are paid in full."
              />
            }
          />
        </Card>
        <Card className="h-fit">
          <CardHeader title="By supplier" description="Who you owe the most" />
          <CardBody className="space-y-2.5">
            {data?.by_supplier?.slice(0, 10).map((supplier) => (
              <div key={supplier.name} className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{supplier.name}</span>
                  <span className="block text-xs text-muted">
                    {supplier.count} order{supplier.count === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="tabular font-semibold">{money(supplier.due)}</span>
              </div>
            ))}
            {!data?.by_supplier?.length && <p className="text-sm text-muted">No dues.</p>}
          </CardBody>
        </Card>
      </div>
      <PaySupplierModal row={paying} onClose={() => setPaying(null)} />
    </div>
  );
}
