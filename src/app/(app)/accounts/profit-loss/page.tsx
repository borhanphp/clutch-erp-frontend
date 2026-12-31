"use client";

import { useState, type ReactNode } from "react";
import { Receipt, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { http } from "@/lib/api";
import { date, money, percent } from "@/lib/format";
import { useScopedQuery } from "@/lib/hooks";
import { ADJUSTMENT_REASONS, cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader, Skeleton, StatCard } from "@/components/ui/misc";
import { DateRangePicker, ExportButton, lastDays, type DateRange } from "@/components/reports/shared";
import type { ProfitLoss } from "@/components/accounts/types";

/** Money taken off goes in brackets, as on a printed statement. */
const amount = (value: number) => (value < 0 ? `(${money(-value)})` : money(Math.abs(value)));

const reasonLabel = (reason: string) => ADJUSTMENT_REASONS.find((option) => option.value === reason)?.label ?? reason;

export default function ProfitLossPage() {
  const { branch } = useSession();
  const [range, setRange] = useState<DateRange>(() => lastDays(30));
  const { data, isLoading } = useScopedQuery(["reports", "profit-loss", range], () =>
    http.get<ProfitLoss>("reports/profit-loss", { date_from: range.from, date_to: range.to }),
  );

  const exportRows = data
    ? [
        { line: "Sales (excluding tax)", amount: data.income.sales },
        { line: "Customer returns", amount: -data.income.returns },
        { line: "Repairs (excluding tax)", amount: data.income.repairs },
        { line: "Total income", amount: data.income.total },
        { line: "Cost of goods sold", amount: -data.cost_of_goods.sales },
        { line: "Cost of repair parts", amount: -data.cost_of_goods.repairs },
        { line: "Gross profit", amount: data.gross_profit },
        ...data.stock_adjustments.by_reason.map((row) => ({ line: `Stock adjustment: ${reasonLabel(row.reason)}`, amount: row.amount })),
        ...data.expenses.by_category.map((e) => ({ line: `Expense: ${e.name}`, amount: -e.amount })),
        { line: "Total expenses", amount: -data.expenses.total },
        { line: "Net profit", amount: data.net_profit },
      ]
    : [];

  return (
    <div>
      <PageHeader
        title="Profit & loss"
        description={`What the business earned in this period${branch ? ` at ${branch.name}` : " across all branches"}: income, less what the goods cost, stock lost, and running expenses.`}
        breadcrumbs={[{ label: "Accounts" }, { label: "Profit & loss" }]}
        actions={
          <>
            <DateRangePicker value={range} onChange={setRange} />
            <ExportButton filename={`profit-loss-${range.from}-to-${range.to}.csv`} rows={exportRows} disabled={!data} />
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Income" value={money(data?.income.total ?? 0)} icon={<Wallet className="h-[18px] w-[18px]" />} loading={isLoading} />
        <StatCard
          label="Gross profit"
          value={money(data?.gross_profit ?? 0)}
          hint={data?.gross_margin != null ? `${percent(data.gross_margin)} margin` : undefined}
          icon={<TrendingUp className="h-[18px] w-[18px]" />}
          tone="blue"
          loading={isLoading}
        />
        <StatCard label="Expenses" value={money(data?.expenses.total ?? 0)} icon={<Receipt className="h-[18px] w-[18px]" />} tone="amber" loading={isLoading} />
        <StatCard
          label="Net profit"
          value={money(data?.net_profit ?? 0)}
          hint={data?.net_margin != null ? `${percent(data.net_margin)} of income` : undefined}
          icon={(data?.net_profit ?? 0) >= 0 ? <TrendingUp className="h-[18px] w-[18px]" /> : <TrendingDown className="h-[18px] w-[18px]" />}
          tone={(data?.net_profit ?? 0) >= 0 ? "green" : "red"}
          loading={isLoading}
        />
      </div>

      <Card className="mx-auto max-w-3xl">
        <CardHeader title="Statement" description={data ? `${date(data.from)} – ${date(data.to)}` : undefined} />
        <CardBody>
          {isLoading || !data ? (
            <div className="space-y-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="h-6 w-full" />
              ))}
            </div>
          ) : (
            <div className="text-sm">
              <Section title="Income">
                <Line label="Sales" note={`${data.income.sales_count} sales, excluding ${money(data.income.sales_tax)} tax`} value={data.income.sales} />
                {data.income.returns_count > 0 && (
                  <Line label="Customer returns" note={`${data.income.returns_count} return${data.income.returns_count === 1 ? "" : "s"}`} value={-data.income.returns} />
                )}
                <Line
                  label="Repairs"
                  note={`${data.income.repairs_count} repair${data.income.repairs_count === 1 ? "" : "s"} delivered${data.income.repairs_tax > 0 ? `, excluding ${money(data.income.repairs_tax)} tax` : ""}`}
                  value={data.income.repairs} />
                <Total label="Total income" value={data.income.total} />
              </Section>
              <Section title="Cost of goods">
                <Line label="Products sold" value={-data.cost_of_goods.sales} />
                <Line label="Parts used in repairs" value={-data.cost_of_goods.repairs} />
                <Total label="Gross profit" value={data.gross_profit} note={data.gross_margin != null ? `${percent(data.gross_margin)} margin` : undefined} />
              </Section>
              {data.stock_adjustments.by_reason.length > 0 && (
                <Section title="Stock lost and found">
                  {data.stock_adjustments.by_reason.map((row) => (
                    <Line key={row.reason} label={reasonLabel(row.reason)} value={row.amount} />
                  ))}
                  <Total label={data.stock_adjustments.total < 0 ? "Total stock loss" : "Total stock gain"} value={data.stock_adjustments.total} />
                </Section>
              )}
              <Section title="Expenses">
                {data.expenses.by_category.length ? (
                  data.expenses.by_category.map((expense) => <Line key={expense.name} label={expense.name} value={-expense.amount} />)
                ) : (
                  <p className="py-2 text-muted">No expenses recorded in this period.</p>
                )}
                <Total label="Total expenses" value={-data.expenses.total} />
              </Section>
              <div
                className={cn(
                  "mt-2 flex items-center justify-between rounded-xl px-4 py-3.5",
                  data.net_profit >= 0 ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" : "bg-red-500/10 text-red-700 dark:text-red-300",
                )}
              >
                <span className="text-base font-bold">{data.net_profit >= 0 ? "Net profit" : "Net loss"}</span>
                <span className="tabular text-xl font-bold">{money(Math.abs(data.net_profit))}</span>
              </div>
              <p className="mt-3 text-xs text-muted">
                Sales count when they are completed and repairs when they are delivered, whether or not they are paid yet. Returns come off on the day the goods
                came back. Stock adjustments count at cost; the first stock entered for a product is not a gain. Money put in or taken out by the owner is not
                income or an expense.
              </p>
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <p className="mb-1 text-[11px] font-semibold tracking-wider text-muted uppercase">{title}</p>
      <div className="divide-y divide-line">{children}</div>
    </div>
  );
}

function Line({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <span className="min-w-0">
        <span className="text-ink-2">{label}</span>
        {note && <span className="block text-xs text-muted">{note}</span>}
      </span>
      <span className={cn("tabular whitespace-nowrap", value < 0 ? "text-ink-2" : "text-ink")}>{amount(value)}</span>
    </div>
  );
}

function Total({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 font-semibold">
      <span>
        {label}
        {note && <span className="ml-2 text-xs font-normal text-muted">{note}</span>}
      </span>
      <span className="tabular whitespace-nowrap">{amount(value)}</span>
    </div>
  );
}
