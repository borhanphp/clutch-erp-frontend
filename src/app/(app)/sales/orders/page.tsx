"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Globe, Plus, ShoppingCart } from "lucide-react";
import { http } from "@/lib/api";
import { date, money } from "@/lib/format";
import { useDebounced, useScopedQuery } from "@/lib/hooks";
import type { Paginated, SalesOrder } from "@/lib/types";
import { returnLabel } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/form";
import { Avatar, EmptyState, FilterBar, PageHeader, SearchInput, Tabs } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { statusCounts } from "@/components/documents/parts";

type Status = "all" | "draft" | "confirmed" | "fulfilled" | "cancelled";

type Channel = "all" | "pos" | "order" | "online";

const CHANNELS: Channel[] = ["all", "pos", "order", "online"];

const TABS: { value: Status; label: string }[] = [
  { value: "all", label: "All" },
  { value: "draft", label: "Draft" },
  { value: "confirmed", label: "Confirmed" },
  { value: "fulfilled", label: "Fulfilled" },
  { value: "cancelled", label: "Cancelled" },
];

export default function SalesOrdersPage() {
  return (
    <Suspense>
      <SalesOrders />
    </Suspense>
  );
}

function SalesOrders() {
  const router = useRouter();
  // Links such as the top bar's "new web orders" open the list already filtered.
  const params = useSearchParams();
  const [status, setStatus] = useState<Status>(() => {
    const value = params.get("status") as Status;
    return TABS.some((tab) => tab.value === value) ? value : "all";
  });
  const [channel, setChannel] = useState<Channel>(() => {
    const value = params.get("channel") as Channel;
    return CHANNELS.includes(value) ? value : "all";
  });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);

  const { data, isLoading, isFetching } = useScopedQuery(["sales-orders", "list", status, channel, debounced, page], () =>
    http.get<Paginated<SalesOrder> & { counts: unknown }>("sales-orders", {
      status: status === "all" ? undefined : status,
      channel: channel === "all" ? undefined : channel,
      search: debounced,
      page,
    }),
  );

  const counts = statusCounts(data?.counts);
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);

  const columns: Column<SalesOrder>[] = [
    {
      key: "number",
      header: "Order",
      cell: (o) => (
        <div>
          <p className="font-mono text-[13px] font-semibold text-ink">
            {o.number}
            {o.channel === "pos" && <Badge tone="violet" className="ml-2 font-sans">Till</Badge>}
            {o.channel === "online" && (
              <Badge tone="blue" className="ml-2 font-sans">
                <Globe className="h-3 w-3" /> Web
              </Badge>
            )}
          </p>
          {o.customer_reference && <p className="text-[11px] text-muted">Ref {o.customer_reference}</p>}
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      cell: (o) =>
        o.customer ? (
          <div className="flex items-center gap-2.5">
            <Avatar name={o.customer.name} size="sm" />
            <span className="font-medium text-ink">{o.customer.name}</span>
          </div>
        ) : o.shipping_name ? (
          <span className="font-medium text-ink">{o.shipping_name}</span>
        ) : (
          <span className="text-muted italic">Walk-in customer</span>
        ),
    },
    {
      key: "branch",
      header: "Branch",
      cell: (o) => (
        <span className="text-ink-2">
          {o.branch?.name}
          <span className="ml-1.5 font-mono text-[11px] text-muted">{o.branch?.code}</span>
        </span>
      ),
    },
    { key: "order_date", header: "Date", cell: (o) => <span className="whitespace-nowrap text-ink-2">{date(o.order_date)}</span> },
    { key: "items", header: "Lines", align: "right", cell: (o) => <span className="tabular text-ink-2">{o.items_count ?? "—"}</span> },
    { key: "total", header: "Total", align: "right", cell: (o) => <span className="tabular font-semibold text-ink">{money(o.total)}</span> },
    {
      key: "status",
      header: "Status",
      cell: (o) => (
        <span className="inline-flex flex-wrap gap-1.5">
          <StatusBadge status={o.status} />
          {o.returned_total > 0 && <Badge tone="amber">{returnLabel(o)}</Badge>}
        </span>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Sales orders"
        description="Quote, confirm and fulfil customer orders. Fulfilment deducts stock and captures cost of goods sold."
        breadcrumbs={[{ label: "Sales" }, { label: "Sales orders" }]}
        actions={
          <ButtonLink href="/sales/orders/new" icon={<Plus className="h-4 w-4" />}>
            New sales order
          </ButtonLink>
        }
      />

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
          <Select
            value={channel}
            onChange={(e) => {
              setChannel(e.target.value as Channel);
              setPage(1);
            }}
            aria-label="Where the sale was made"
            className="w-full lg:w-52"
          >
            <option value="all">All sales</option>
            <option value="pos">Till (POS) sales</option>
            <option value="order">Sales orders</option>
            <option value="online">Online (web shop) orders</option>
          </Select>
          <SearchInput
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search number, customer, phone or reference…"
            className="w-full lg:w-80"
          />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={data?.data}
          loading={isLoading || isFetching}
          rowKey={(o) => o.id}
          onRowClick={(o) => router.push(`/sales/orders/${o.id}`)}
          empty={
            total === 0 && !debounced ? (
              <EmptyState
                icon={<ShoppingCart className="h-6 w-6" />}
                title="No sales orders yet"
                description="Create a sales order to sell stock from one of your branches."
                action={
                  <ButtonLink href="/sales/orders/new" icon={<Plus className="h-4 w-4" />}>
                    New sales order
                  </ButtonLink>
                }
              />
            ) : undefined
          }
          footer={<Pagination page={data} onChange={setPage} />}
        />
      </Card>
    </div>
  );
}
