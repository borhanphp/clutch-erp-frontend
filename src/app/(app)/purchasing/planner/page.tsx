"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertOctagon, Bot, ClipboardList, Gauge, PackageSearch, Play, Settings2, ShoppingCart, Sparkles, X, Zap } from "lucide-react";
import { http } from "@/lib/api";
import { date, money, num, qty } from "@/lib/format";
import { useApiMutation, usePermissions, useScopedQuery } from "@/lib/hooks";
import type { Partner, ProductForecast, RaisedOrder, ReorderLine, ReorderPlan, ReorderSettings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Select, Switch, Input } from "@/components/ui/form";
import { EmptyState, FilterBar, PageHeader, SearchInput, Skeleton, StatCard, Tabs } from "@/components/ui/misc";
import { Drawer, Modal } from "@/components/ui/overlay";
import { DataTable, type Column } from "@/components/ui/table";
import { CellInput, ErrorBanner } from "@/components/documents/parts";
import { ForecastPanel } from "@/components/purchasing/reorder/forecast-panel";
import { BASIS, METHOD, ReorderStatusBadge } from "@/components/purchasing/reorder/labels";

type View = "action" | "soon" | "auto" | "all";

interface Selection {
  line: ReorderLine;
  quantity: string;
  supplierId: string;
}

const keyOf = (line: ReorderLine) => `${line.branch_id}-${line.product_id}`;

export default function ReorderPlannerPage() {
  const permissions = usePermissions();
  const { branch } = useSession();
  const [view, setView] = useState<View>("action");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Record<string, Selection>>({});
  const [detail, setDetail] = useState<ReorderLine | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [enabling, setEnabling] = useState(false);

  const { data, isLoading, isFetching } = useScopedQuery(["reorder", "plan"], () => http.get<ReorderPlan>("reorder/plan"));
  const suppliers = useScopedQuery(["suppliers", "all"], () => http.get<Partner[]>("suppliers", { all: true }));

  const run = useApiMutation(() => http.post<{ message: string; orders: RaisedOrder[] }>("reorder/run"), {
    invalidate: [["reorder"], ["purchase-orders"]],
    success: (result) => result.message,
  });
  const toggle = useApiMutation(
    (vars: { product_ids: number[]; enabled: boolean; preferred_supplier_id?: number | null }) =>
      http.post<{ message: string; missing_supplier: number }>("reorder/auto-reorder", vars),
    { invalidate: [["reorder"], ["products"]], success: (result) => result.message },
  );

  const lines = data?.lines;
  const summary = data?.summary;
  const settings = data?.settings;

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (lines ?? []).filter((line) => {
      if (term && !line.name.toLowerCase().includes(term) && !line.sku.toLowerCase().includes(term)) return false;
      if (view === "action") return line.needs_order || line.status === "out";
      if (view === "soon") return line.status === "soon";
      if (view === "auto") return line.auto_reorder;
      return true;
    });
  }, [lines, search, view]);

  const counts = useMemo(
    () => ({
      action: (lines ?? []).filter((l) => l.needs_order || l.status === "out").length,
      soon: (lines ?? []).filter((l) => l.status === "soon").length,
      auto: (lines ?? []).filter((l) => l.auto_reorder).length,
      all: lines?.length ?? 0,
    }),
    [lines],
  );

  const selection = Object.values(selected);
  const selectedValue = selection.reduce((sum, s) => sum + Number(s.quantity || 0) * s.line.unit_cost, 0);

  const toggleSelected = (line: ReorderLine) =>
    setSelected((current) => {
      const next = { ...current };
      const key = keyOf(line);
      if (next[key]) delete next[key];
      else
        next[key] = {
          line,
          quantity: String(line.suggested_quantity > 0 ? line.suggested_quantity : Math.max(1, line.reorder_quantity)),
          supplierId: line.supplier ? String(line.supplier.id) : "",
        };
      return next;
    });

  const selectableRows = filtered;
  const allSelected = selectableRows.length > 0 && selectableRows.every((line) => selected[keyOf(line)]);
  const selectAll = () =>
    setSelected((current) => {
      if (allSelected) {
        const next = { ...current };
        selectableRows.forEach((line) => delete next[keyOf(line)]);
        return next;
      }
      const next = { ...current };
      selectableRows.forEach((line) => {
        next[keyOf(line)] ??= {
          line,
          quantity: String(line.suggested_quantity > 0 ? line.suggested_quantity : Math.max(1, line.reorder_quantity)),
          supplierId: line.supplier ? String(line.supplier.id) : "",
        };
      });
      return next;
    });

  const showBranch = !branch;

  const columns: Column<ReorderLine>[] = [
    {
      key: "product",
      header: (
        <span className="flex items-center gap-3">
          {permissions.manageInventory && <Checkbox checked={allSelected} onChange={selectAll} aria-label="Select all shown" />}
          Product
        </span>
      ),
      cell: (line) => (
        <div className="flex items-start gap-3">
          {permissions.manageInventory && (
            <span onClick={(event) => event.stopPropagation()} className="-m-2 p-2">
              <Checkbox checked={!!selected[keyOf(line)]} onChange={() => toggleSelected(line)} aria-label={`Select ${line.name}`} />
            </span>
          )}
          <span className="min-w-0 md:min-w-[200px]">
            <span className="block font-medium text-ink">{line.name}</span>
            <span className="block font-mono text-[11px] text-muted">
              {line.sku}
              {showBranch && <span className="font-sans"> · {line.branch_name}</span>}
            </span>
          </span>
        </div>
      ),
    },
    { key: "status", header: "Status", cell: (line) => <ReorderStatusBadge status={line.status} /> },
    {
      key: "stock",
      className: "whitespace-nowrap",
      header: "Stock",
      align: "right",
      cell: (line) => (
        <span className="block text-right">
          <span className={cn("tabular block font-semibold", line.on_hand <= 0 && "text-red-600 dark:text-red-400")}>{qty(line.on_hand, line.unit)}</span>
          {line.on_order > 0 && <span className="tabular block text-xs text-muted">+{qty(line.on_order)} on order</span>}
        </span>
      ),
    },
    {
      key: "demand",
      className: "whitespace-nowrap",
      header: "Demand",
      mobileLabel: "Sells",
      align: "right",
      cell: (line) => (
        <span className="block text-right">
          <span className="tabular block font-medium">{num(line.daily_demand, { maximumFractionDigits: 1 })}/day</span>
          <span className="tabular block text-xs text-muted">{num(line.forecast_30, { maximumFractionDigits: 0 })} next 30d</span>
        </span>
      ),
    },
    {
      key: "cover",
      className: "whitespace-nowrap",
      header: "Runs out",
      align: "right",
      cell: (line) =>
        line.days_of_cover === null ? (
          <span className="text-muted">—</span>
        ) : (
          <span className="block text-right">
            <span className={cn("tabular block font-medium", line.days_of_cover < line.lead_time_days && "text-red-600 dark:text-red-400")}>
              {line.days_of_cover < 1 ? "Today" : `${num(line.days_of_cover, { maximumFractionDigits: 0 })} days`}
            </span>
            <span className="block text-xs text-muted">delivery {num(line.lead_time_days, { maximumFractionDigits: 0 })}d</span>
          </span>
        ),
    },
    {
      key: "point",
      className: "whitespace-nowrap",
      header: "Reorder at",
      align: "right",
      hideOnMobile: true,
      cell: (line) => (
        <span className="block text-right">
          <span className="tabular block font-medium">{qty(Math.round(line.reorder_point * 10) / 10)}</span>
          <span className="block text-xs text-muted">{BASIS[line.reorder_point_basis]}</span>
        </span>
      ),
    },
    {
      key: "order",
      className: "whitespace-nowrap",
      header: "Order",
      align: "right",
      cell: (line) =>
        line.needs_order ? (
          <span className="block text-right">
            <span className="tabular block font-bold text-ink">{qty(line.suggested_quantity, line.unit)}</span>
            <span className="tabular block text-xs text-muted">{money(line.estimated_cost)}</span>
          </span>
        ) : (
          <span className="block text-right text-xs text-muted">
            {line.on_order > 0 ? "Already on order" : line.reorder_date ? `Next on ${date(line.reorder_date, "d MMM")}` : "—"}
          </span>
        ),
    },
    {
      key: "supplier",
      header: "Supplier",
      cell: (line) =>
        line.supplier ? (
          <span className="block max-w-[160px] truncate text-ink-2">{line.supplier.name}</span>
        ) : (
          <span className="text-xs text-amber-700 dark:text-amber-400">Not set</span>
        ),
    },
    {
      key: "auto",
      header: "Auto",
      mobileLabel: "Auto-reorder",
      cell: (line) => (
        <span onClick={(event) => event.stopPropagation()} className="inline-flex">
          <Switch
            checked={line.auto_reorder}
            disabled={!permissions.manageInventory || toggle.isPending}
            onChange={(enabled) => toggle.mutate({ product_ids: [line.product_id], enabled })}
          />
        </span>
      ),
    },
    {
      key: "forecast",
      header: "Forecast",
      hideOnMobile: true,
      cell: (line) => (
        <span className="block text-xs whitespace-nowrap text-ink-2" title={METHOD[line.method].description}>
          {METHOD[line.method].label}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Reorder planner"
        description="Forecast demand, see what to order before you run out, and let purchase orders raise themselves."
        breadcrumbs={[{ label: "Purchasing" }, { label: "Reorder planner" }]}
        actions={
          <>
            {permissions.manageCompanies && (
              <Button variant="secondary" icon={<Settings2 className="h-4 w-4" />} onClick={() => setSettingsOpen(true)}>
                Settings
              </Button>
            )}
            {permissions.manageInventory && (
              <Button icon={<Play className="h-4 w-4" />} loading={run.isPending} onClick={() => run.mutate(undefined)} disabled={!settings?.auto_reorder_enabled}>
                Run auto-reorder now
              </Button>
            )}
          </>
        }
      />

      {settings && <AutoBanner settings={settings} summary={summary} onSettings={permissions.manageCompanies ? () => setSettingsOpen(true) : undefined} />}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Out of stock" value={summary?.out ?? 0} icon={<AlertOctagon className="h-[18px] w-[18px]" />} tone="red" loading={isLoading} hint="Nothing left to sell" />
        <StatCard
          label="Runs out before delivery"
          value={summary?.urgent ?? 0}
          icon={<Zap className="h-[18px] w-[18px]" />}
          tone="amber"
          loading={isLoading}
          hint="Order today"
        />
        <StatCard
          label="To order now"
          value={summary?.needs_order ?? 0}
          icon={<ShoppingCart className="h-[18px] w-[18px]" />}
          tone="brand"
          loading={isLoading}
          hint={`≈ ${money(summary?.order_value ?? 0)}`}
        />
        <StatCard
          label="Forecast accuracy"
          value={summary?.accuracy === null || summary?.accuracy === undefined ? "—" : `${summary.accuracy}%`}
          icon={<Gauge className="h-[18px] w-[18px]" />}
          tone="violet"
          loading={isLoading}
          hint={summary ? `Weekly totals, ${summary.forecasted} of ${summary.lines} items` : undefined}
        />
      </div>

      <Card className="overflow-hidden">
        <FilterBar>
          <Tabs<View>
            value={view}
            onChange={setView}
            tabs={[
              { value: "action", label: "Needs action", count: counts.action },
              { value: "soon", label: "This week", count: counts.soon },
              { value: "auto", label: "Auto-reorder", count: counts.auto },
              { value: "all", label: "All", count: counts.all },
            ]}
          />
          <div className="flex-1" />
          <SearchInput value={search} onChange={setSearch} placeholder="Search product or SKU…" className="w-full lg:w-72" />
        </FilterBar>
        <DataTable
          columns={columns}
          rows={filtered}
          loading={isLoading || isFetching}
          rowKey={keyOf}
          onRowClick={setDetail}
          empty={
            <EmptyState
              icon={<PackageSearch className="h-6 w-6" />}
              title={view === "action" ? "Nothing needs ordering" : "No products here"}
              description={
                view === "action"
                  ? "Every product is above its reorder point once stock on order is counted."
                  : view === "auto"
                    ? "Switch on auto-reorder for a product to have purchase orders raised for it automatically."
                    : "Try another filter or search."
              }
            />
          }
        />
      </Card>

      {selection.length > 0 && (
        <div className="fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 lg:right-6 lg:bottom-6 lg:left-[calc(264px+1.5rem)]">
          <div className="animate-pop-in mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-2.5 pl-4 shadow-pop">
            <p className="min-w-0 flex-1 text-sm">
              <span className="font-semibold">{selection.length} selected</span>
              <span className="text-muted"> · ≈ {money(selectedValue)}</span>
            </p>
            <Button variant="ghost" size="sm" icon={<X className="h-3.5 w-3.5" />} onClick={() => setSelected({})}>
              Clear
            </Button>
            <Button variant="secondary" size="sm" icon={<Bot className="h-3.5 w-3.5" />} onClick={() => setEnabling(true)}>
              Auto-reorder
            </Button>
            <Button size="sm" icon={<ClipboardList className="h-3.5 w-3.5" />} onClick={() => setOrdering(true)}>
              Create POs
            </Button>
          </div>
        </div>
      )}

      {detail && settings && <ForecastDrawer line={detail} settings={settings} onClose={() => setDetail(null)} />}
      {settingsOpen && settings && <SettingsDrawer settings={settings} onClose={() => setSettingsOpen(false)} />}
      {ordering && (
        <CreateOrdersModal
          selection={selection}
          suppliers={suppliers.data ?? []}
          onChange={(key, patch) => setSelected((current) => ({ ...current, [key]: { ...current[key], ...patch } }))}
          onClose={() => setOrdering(false)}
          onDone={() => {
            setOrdering(false);
            setSelected({});
          }}
        />
      )}
      {enabling && (
        <EnableAutoModal
          productIds={[...new Set(selection.map((s) => s.line.product_id))]}
          suppliers={suppliers.data ?? []}
          loading={toggle.isPending}
          onSubmit={(enabled, supplierId) =>
            toggle.mutate(
              { product_ids: [...new Set(selection.map((s) => s.line.product_id))], enabled, preferred_supplier_id: supplierId },
              {
                onSuccess: () => {
                  setEnabling(false);
                  setSelected({});
                },
              },
            )
          }
          onClose={() => setEnabling(false)}
        />
      )}
    </div>
  );
}

function AutoBanner({ settings, summary, onSettings }: { settings: ReorderSettings; summary?: ReorderPlan["summary"]; onSettings?: () => void }) {
  const on = settings.auto_reorder_enabled;
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center",
        on ? "border-brand/25 bg-brand/[0.06]" : "border-line bg-surface-2",
      )}
    >
      <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", on ? "bg-brand text-on-brand" : "bg-surface-3 text-muted")}>
        <Sparkles className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold text-ink">Auto-reorder is {on ? "on" : "off"}</p>
        <p className="text-muted">
          {on
            ? `When a product with auto-reorder switched on drops to its reorder point, a ${settings.auto_po_status === "ordered" ? "purchase order is sent to its supplier" : "draft purchase order is raised for you to check"}. ${summary?.auto_products ?? 0} product${summary?.auto_products === 1 ? "" : "s"} switched on.`
            : "No purchase orders are raised automatically. You can still create them from this plan."}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {on && (summary?.auto_drafts ?? 0) > 0 && (
          <ButtonLink href="/purchasing/orders" variant="secondary" size="sm">
            {summary?.auto_drafts} auto draft{summary?.auto_drafts === 1 ? "" : "s"} to review
          </ButtonLink>
        )}
        {onSettings && (
          <Button variant="ghost" size="sm" onClick={onSettings}>
            {on ? "Change" : "Turn on"}
          </Button>
        )}
      </div>
    </div>
  );
}

function ForecastDrawer({ line, settings, onClose }: { line: ReorderLine; settings: ReorderSettings; onClose: () => void }) {
  const { data, isLoading } = useScopedQuery(["reorder", "product", line.product_id], () => http.get<ProductForecast[]>(`reorder/products/${line.product_id}`));
  const branchLine = data?.find((b) => b.branch_id === line.branch_id);

  return (
    <Drawer
      open
      onClose={onClose}
      width="lg"
      title={line.name}
      description={`${line.sku} · ${line.branch_name}`}
      footer={
        <ButtonLink href={`/catalog/products/${line.product_id}`} variant="secondary">
          Open product
        </ButtonLink>
      }
    >
      {isLoading || !branchLine ? (
        <div className="space-y-4">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : (
        <ForecastPanel line={branchLine} serviceLevel={settings.reorder_service_level} coverDays={settings.reorder_cover_days} />
      )}
    </Drawer>
  );
}

const SERVICE_LEVELS = [
  { value: 90, label: "90% · lean stock, occasional stock-outs" },
  { value: 95, label: "95% · balanced (recommended)" },
  { value: 97.5, label: "97.5% · rarely out of stock" },
  { value: 99, label: "99% · almost never out, more cash in stock" },
];

function SettingsDrawer({ settings, onClose }: { settings: ReorderSettings; onClose: () => void }) {
  const [form, setForm] = useState({
    auto_reorder_enabled: settings.auto_reorder_enabled,
    reorder_service_level: String(settings.reorder_service_level),
    reorder_cover_days: String(settings.reorder_cover_days),
    auto_po_status: settings.auto_po_status,
  });
  const save = useApiMutation((payload: Record<string, unknown>) => http.put<ReorderSettings>("reorder/settings", payload), {
    invalidate: [["reorder"]],
    success: "Reorder settings saved",
    onSuccess: onClose,
  });
  const err = (field: string) => save.error?.field(field);

  return (
    <Drawer
      open
      onClose={onClose}
      width="md"
      title="Auto-reorder settings"
      description="Applies to every branch of this company."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={save.isPending}
            onClick={() =>
              save.mutate({
                auto_reorder_enabled: form.auto_reorder_enabled,
                reorder_service_level: Number(form.reorder_service_level),
                reorder_cover_days: Number(form.reorder_cover_days),
                auto_po_status: form.auto_po_status,
              })
            }
          >
            Save settings
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Switch
          checked={form.auto_reorder_enabled}
          onChange={(value) => setForm((f) => ({ ...f, auto_reorder_enabled: value }))}
          label="Raise purchase orders automatically"
          description="For products with auto-reorder switched on, as soon as a sale, repair or transfer takes them to their reorder point, and in an hourly check."
        />
        <Field label="When an order is raised" error={err("auto_po_status")}>
          {(id) => (
            <Select id={id} value={form.auto_po_status} onChange={(e) => setForm((f) => ({ ...f, auto_po_status: e.target.value as ReorderSettings["auto_po_status"] }))}>
              <option value="draft">Save it as a draft for me to check (recommended)</option>
              <option value="ordered">Mark it as sent to the supplier straight away</option>
            </Select>
          )}
        </Field>
        <Field label="Stock availability target" hint="Sizes the safety buffer from how wrong the forecast has been and how late deliveries run." error={err("reorder_service_level")}>
          {(id) => (
            <Select id={id} value={form.reorder_service_level} onChange={(e) => setForm((f) => ({ ...f, reorder_service_level: e.target.value }))}>
              {!SERVICE_LEVELS.some((level) => String(level.value) === form.reorder_service_level) && (
                <option value={form.reorder_service_level}>{form.reorder_service_level}%</option>
              )}
              {SERVICE_LEVELS.map((level) => (
                <option key={level.value} value={level.value}>
                  {level.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Order enough for" hint="Days of sales each order covers beyond the reorder point. Longer means fewer, bigger orders." error={err("reorder_cover_days")}>
          {(id) => (
            <Input
              id={id}
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              value={form.reorder_cover_days}
              onChange={(e) => setForm((f) => ({ ...f, reorder_cover_days: e.target.value }))}
              trailing="days"
            />
          )}
        </Field>
        <div className="rounded-xl bg-surface-2 p-3.5 text-xs text-muted">
          A product is only ordered automatically when auto-reorder is switched on for it and it has a preferred supplier. Set both on the
          product, or select rows in the plan and choose <span className="font-semibold text-ink-2">Auto-reorder</span>.
        </div>
      </div>
    </Drawer>
  );
}

function CreateOrdersModal({
  selection,
  suppliers,
  onChange,
  onClose,
  onDone,
}: {
  selection: Selection[];
  suppliers: Partner[];
  onChange: (key: string, patch: Partial<Selection>) => void;
  onClose: () => void;
  onDone: () => void;
}) {
  const create = useApiMutation(
    (lines: { branch_id: number; product_id: number; supplier_id: number; quantity: number }[]) =>
      http.post<{ message: string; orders: RaisedOrder[] }>("reorder/purchase-orders", { lines }),
    { invalidate: [["reorder"], ["purchase-orders"]], success: (result) => result.message },
  );
  const missing = selection.filter((s) => !s.supplierId).length;
  const groups = new Set(selection.filter((s) => s.supplierId).map((s) => `${s.line.branch_id}-${s.supplierId}`)).size;
  const total = selection.reduce((sum, s) => sum + Number(s.quantity || 0) * s.line.unit_cost, 0);

  if (create.data) {
    return (
      <Modal open onClose={onDone} title="Purchase orders created" footer={<Button onClick={onDone}>Done</Button>}>
        <ul className="space-y-2">
          {create.data.orders.map((order) => (
            <li key={order.id}>
              <Link href={`/purchasing/orders/${order.id}`} onClick={onDone} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3.5 py-2.5 hover:bg-surface-2">
                <span className="min-w-0">
                  <span className="block font-mono text-sm font-semibold">{order.number}</span>
                  <span className="block truncate text-xs text-muted">
                    {order.supplier} · {order.branch} · {order.lines} line{order.lines === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="tabular text-sm font-semibold">{money(order.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Create purchase orders"
      description={missing ? `Choose a supplier for ${missing} line${missing === 1 ? "" : "s"}.` : `${groups} draft order${groups === 1 ? "" : "s"}, one per supplier and branch · ≈ ${money(total)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={create.isPending}
            disabled={missing > 0}
            onClick={() =>
              create.mutate(
                selection.map((s) => ({ branch_id: s.line.branch_id, product_id: s.line.product_id, supplier_id: Number(s.supplierId), quantity: Number(s.quantity) })),
              )
            }
          >
            Create {groups || ""} draft{groups === 1 ? "" : "s"}
          </Button>
        </>
      }
    >
      <ErrorBanner message={create.error && !Object.keys(create.error.errors).length ? create.error.message : Object.values(create.error?.errors ?? {})[0]?.[0]} />
      <ul className="space-y-2">
        {selection.map((s) => {
          const key = keyOf(s.line);
          return (
            <li key={key} className="grid grid-cols-1 gap-2 rounded-xl border border-line p-3 sm:grid-cols-[1fr_9rem_12rem] sm:items-center">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{s.line.name}</p>
                <p className="truncate text-xs text-muted">
                  {s.line.sku} · {s.line.branch_name} · {qty(s.line.on_hand, s.line.unit)} on hand
                </p>
              </div>
              <CellInput ariaLabel={`Quantity of ${s.line.name}`} value={s.quantity} onChange={(value) => onChange(key, { quantity: value })} suffix={s.line.unit ?? undefined} />
              <Select aria-label={`Supplier for ${s.line.name}`} value={s.supplierId} onChange={(e) => onChange(key, { supplierId: e.target.value })} invalid={!s.supplierId}>
                <option value="">Choose supplier…</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </Select>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

function EnableAutoModal({
  productIds,
  suppliers,
  loading,
  onSubmit,
  onClose,
}: {
  productIds: number[];
  suppliers: Partner[];
  loading: boolean;
  onSubmit: (enabled: boolean, supplierId: number | null) => void;
  onClose: () => void;
}) {
  const [supplierId, setSupplierId] = useState("");
  return (
    <Modal
      open
      onClose={onClose}
      title="Auto-reorder"
      description={`${productIds.length} product${productIds.length === 1 ? "" : "s"} selected`}
      footer={
        <>
          <Button variant="ghost" onClick={() => onSubmit(false, null)} disabled={loading}>
            Switch off
          </Button>
          <Button loading={loading} onClick={() => onSubmit(true, supplierId ? Number(supplierId) : null)}>
            Switch on
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-ink-2">
          Switched-on products get a purchase order raised automatically when they reach their reorder point. Each one needs a preferred supplier.
        </p>
        <Field label="Preferred supplier" hint="Leave as is to keep each product's current supplier.">
          {(id) => (
            <Select id={id} value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">Keep current supplier</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Badge tone="slate">Applies to the product at every branch</Badge>
      </div>
    </Modal>
  );
}
