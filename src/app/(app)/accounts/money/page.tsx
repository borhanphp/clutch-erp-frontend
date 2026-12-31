"use client";

import { useState, type FormEvent } from "react";
import { ArrowLeftRight, ArrowDownLeft, ArrowUpRight, FileText, Pencil, Plus, Wallet } from "lucide-react";
import { http } from "@/lib/api";
import { date, money, today } from "@/lib/format";
import { useApiMutation, useScopedQuery, useTransientState } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormGrid, Input, Select, Switch } from "@/components/ui/form";
import { Drawer, Modal } from "@/components/ui/overlay";
import { EmptyState, PageHeader, Skeleton, StatCard } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { ACCOUNT_TYPES, ACCOUNTS_KEY, AccountIcon, AccountSelect, useMoneyAccounts } from "@/components/accounts/shared";
import type { AccountEntry, AccountEntryType, MoneyAccount, MoneyAccountType, StatementPayload } from "@/components/accounts/types";

const ENTRY_TYPES: Record<AccountEntryType, { label: string; tone: "green" | "red" | "blue" | "violet" | "amber" | "slate" }> = {
  customer_payment: { label: "Customer payment", tone: "green" },
  customer_refund: { label: "Customer refund", tone: "red" },
  supplier_payment: { label: "Supplier payment", tone: "amber" },
  expense: { label: "Expense", tone: "red" },
  transfer: { label: "Transfer", tone: "blue" },
  deposit: { label: "Money in", tone: "violet" },
  withdrawal: { label: "Money out", tone: "slate" },
};

export default function MoneyAccountsPage() {
  const { data, isLoading } = useMoneyAccounts();
  const [editing, setEditing] = useTransientState<MoneyAccount | "new" | null>(null);
  const [statement, setStatement] = useTransientState<MoneyAccount | null>(null);
  const [adjusting, setAdjusting] = useTransientState<MoneyAccount | null>(null);
  const [transferring, setTransferring] = useTransientState(false);

  const accounts = data?.accounts ?? [];
  const totalOf = (type: MoneyAccountType) => accounts.filter((a) => a.is_active && a.type === type).reduce((sum, a) => sum + a.balance, 0);

  return (
    <div>
      <PageHeader
        title="Cash & bank"
        description="Where your money is right now. Sales, repair payments, expenses and supplier payments update these balances automatically."
        breadcrumbs={[{ label: "Accounts" }, { label: "Cash & bank" }]}
        actions={
          <>
            <Button variant="secondary" icon={<ArrowLeftRight className="h-4 w-4" />} onClick={() => setTransferring(true)} disabled={accounts.length < 2}>
              Transfer
            </Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>
              New account
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Total balance" value={money(data?.total ?? 0)} icon={<Wallet className="h-[18px] w-[18px]" />} loading={isLoading} />
        {(Object.keys(ACCOUNT_TYPES) as MoneyAccountType[]).map((type) => {
          const Icon = ACCOUNT_TYPES[type].icon;
          return (
            <StatCard
              key={type}
              label={ACCOUNT_TYPES[type].label}
              value={money(totalOf(type))}
              icon={<Icon className="h-[18px] w-[18px]" />}
              tone={type === "cash" ? "green" : type === "bank" ? "blue" : "violet"}
              loading={isLoading}
            />
          );
        })}
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Wallet className="h-6 w-6" />}
            title="No accounts yet"
            description="Add your cash drawer, bank accounts and bKash/Nagad wallets with today's balance. Accounts are also created automatically the first time money comes in."
            action={<Button onClick={() => setEditing("new")}>Add an account</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {accounts.map((account) => (
            <Card key={account.id} className={cn("flex flex-col p-5", !account.is_active && "opacity-60")}>
              <div className="flex items-start gap-3">
                <AccountIcon type={account.type} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{account.name}</p>
                  <p className="truncate text-xs text-muted">
                    {[ACCOUNT_TYPES[account.type].label, account.branch?.name, account.account_number].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {!account.is_active && <Badge>Inactive</Badge>}
              </div>
              <p className={cn("tabular mt-4 text-2xl font-bold tracking-tight", account.balance < 0 ? "text-red-600 dark:text-red-400" : "text-ink")}>
                {money(account.balance)}
              </p>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
                <Button size="sm" variant="secondary" icon={<FileText className="h-3.5 w-3.5" />} onClick={() => setStatement(account)}>
                  Statement
                </Button>
                {account.is_active && (
                  <Button size="sm" variant="secondary" icon={<ArrowDownLeft className="h-3.5 w-3.5" />} onClick={() => setAdjusting(account)}>
                    Money in / out
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Pencil className="h-3.5 w-3.5" />}
                  onClick={() => setEditing(account)}
                  className="ml-auto"
                  aria-label={`Edit ${account.name}`}
                />
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New account" : "Edit account"}>
        {editing !== null && (
          <AccountForm key={editing === "new" ? "new" : editing.id} account={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        )}
      </Modal>
      <Modal open={transferring} onClose={() => setTransferring(false)} title="Transfer between accounts" description="For example, banking the day's cash.">
        {transferring && <TransferForm onDone={() => setTransferring(false)} />}
      </Modal>
      <Modal open={adjusting !== null} onClose={() => setAdjusting(null)} title="Money in / out" description={adjusting?.name}>
        {adjusting && <AdjustForm account={adjusting} onDone={() => setAdjusting(null)} />}
      </Modal>
      <Drawer
        open={statement !== null}
        onClose={() => setStatement(null)}
        width="xl"
        title={statement?.name ?? ""}
        description="Every movement of money in this account, newest first."
      >
        {statement && <Statement account={statement} />}
      </Drawer>
    </div>
  );
}

function AccountForm({ account, onDone }: { account: MoneyAccount | null; onDone: () => void }) {
  const { company } = useSession();
  const [form, setForm] = useState({
    name: account?.name ?? "",
    type: account?.type ?? ("cash" as MoneyAccountType),
    branch_id: account?.branch_id ? String(account.branch_id) : "",
    account_number: account?.account_number ?? "",
    opening_balance: account ? String(account.opening_balance) : "",
    is_active: account?.is_active ?? true,
  });
  const save = useApiMutation(
    () => {
      const body = {
        ...form,
        branch_id: form.branch_id ? Number(form.branch_id) : null,
        opening_balance: Number(form.opening_balance || 0),
        account_number: form.account_number || null,
      };
      return account ? http.put(`accounts/money-accounts/${account.id}`, body) : http.post("accounts/money-accounts", body);
    },
    { invalidate: [ACCOUNTS_KEY], success: account ? "Account saved" : "Account added", onSuccess: onDone },
  );
  const err = (field: string) => save.error?.field(field);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormGrid>
        <Field label="Name" required error={err("name")}>
          {(id) => (
            <Input
              id={id}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g. Cash drawer, City Bank, bKash"
              invalid={!!err("name")}
              autoFocus
            />
          )}
        </Field>
        <Field label="Type" required error={err("type")}>
          {(id) => (
            <Select id={id} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as MoneyAccountType })}>
              {(Object.keys(ACCOUNT_TYPES) as MoneyAccountType[]).map((type) => (
                <option key={type} value={type}>
                  {ACCOUNT_TYPES[type].label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label="Branch"
          error={err("branch_id")}
          hint={form.type === "cash" ? "Cash taken at this branch goes into this drawer." : "Leave as all branches for a shared account."}
        >
          {(id) => (
            <Select id={id} value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
              <option value="">All branches</option>
              {company.branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={form.type === "mobile_banking" ? "Wallet number" : "Account number"} error={err("account_number")}>
          {(id) => <Input id={id} value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} placeholder="Optional" />}
        </Field>
        <Field label="Opening balance" error={err("opening_balance")} hint="What was in the account when you started using it here.">
          {(id) => (
            <Input
              id={id}
              type="number"
              step="0.01"
              value={form.opening_balance}
              onChange={(e) => setForm({ ...form, opening_balance: e.target.value })}
              placeholder="0.00"
            />
          )}
        </Field>
      </FormGrid>
      {account && (
        <Switch
          checked={form.is_active}
          onChange={(is_active) => setForm({ ...form, is_active })}
          label="Active"
          description="Inactive accounts keep their history but can't be chosen for new payments."
        />
      )}
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {account ? "Save" : "Add account"}
        </Button>
      </div>
    </form>
  );
}

function TransferForm({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({ from_account_id: "", to_account_id: "", amount: "", date: today(), note: "" });
  const save = useApiMutation(
    () =>
      http.post("accounts/transfers", {
        ...form,
        from_account_id: Number(form.from_account_id),
        to_account_id: Number(form.to_account_id),
        amount: Number(form.amount),
        note: form.note || null,
      }),
    { invalidate: [ACCOUNTS_KEY], success: "Transfer saved", onSuccess: onDone },
  );
  const err = (field: string) => save.error?.field(field);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormGrid>
        <Field label="From" required error={err("from_account_id")}>
          {(id) => (
            <AccountSelect
              id={id}
              value={form.from_account_id}
              onChange={(value) => setForm({ ...form, from_account_id: value })}
              invalid={!!err("from_account_id")}
            />
          )}
        </Field>
        <Field label="To" required error={err("to_account_id")}>
          {(id) => (
            <AccountSelect
              id={id}
              value={form.to_account_id}
              onChange={(value) => setForm({ ...form, to_account_id: value })}
              invalid={!!err("to_account_id")}
              exclude={Number(form.from_account_id) || undefined}
            />
          )}
        </Field>
        <Field label="Amount" required error={err("amount")}>
          {(id) => (
            <Input
              id={id}
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              invalid={!!err("amount")}
            />
          )}
        </Field>
        <Field label="Date" required error={err("date")}>
          {(id) => <Input id={id} type="date" max={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />}
        </Field>
      </FormGrid>
      <Field label="Note" error={err("note")}>
        {(id) => <Input id={id} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. Daily banking" />}
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          Transfer
        </Button>
      </div>
    </form>
  );
}

function AdjustForm({ account, onDone }: { account: MoneyAccount; onDone: () => void }) {
  const [form, setForm] = useState({ direction: "in" as "in" | "out", amount: "", date: today(), description: "" });
  const save = useApiMutation(() => http.post(`accounts/money-accounts/${account.id}/entries`, { ...form, amount: Number(form.amount) }), {
    invalidate: [ACCOUNTS_KEY],
    success: "Saved",
    onSuccess: onDone,
  });
  const err = (field: string) => save.error?.field(field);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {(["in", "out"] as const).map((direction) => (
          <button
            key={direction}
            type="button"
            onClick={() => setForm({ ...form, direction })}
            className={cn(
              "flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition",
              form.direction === direction ? "border-brand bg-brand/5 ring-2 ring-[var(--ring)]" : "border-line hover:border-line-strong",
            )}
          >
            {direction === "in" ? <ArrowDownLeft className="h-4 w-4 text-emerald-600" /> : <ArrowUpRight className="h-4 w-4 text-red-600" />}
            <span>
              <span className="block font-semibold text-ink">{direction === "in" ? "Money in" : "Money out"}</span>
              <span className="block text-xs text-muted">{direction === "in" ? "Capital, a loan, other income" : "Owner drawings, loan repayment"}</span>
            </span>
          </button>
        ))}
      </div>
      <FormGrid>
        <Field label="Amount" required error={err("amount")}>
          {(id) => (
            <Input
              id={id}
              type="number"
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              invalid={!!err("amount")}
              autoFocus
            />
          )}
        </Field>
        <Field label="Date" required error={err("date")}>
          {(id) => <Input id={id} type="date" max={today()} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />}
        </Field>
      </FormGrid>
      <Field label="What for" required error={err("description")} hint="Shop expenses go under Expenses instead, so they count in profit & loss.">
        {(id) => (
          <Input
            id={id}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            invalid={!!err("description")}
            placeholder="e.g. Owner added capital"
          />
        )}
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          Save
        </Button>
      </div>
    </form>
  );
}

function Statement({ account }: { account: MoneyAccount }) {
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching } = useScopedQuery([...ACCOUNTS_KEY, "statement", account.id, page], () =>
    http.get<StatementPayload>(`accounts/money-accounts/${account.id}/entries`, { page }),
  );

  const columns: Column<AccountEntry>[] = [
    { key: "date", header: "Date", cell: (e) => <span className="whitespace-nowrap text-ink-2">{date(e.entry_date)}</span> },
    {
      key: "description",
      header: "Details",
      cell: (e) => (
        <span className="block min-w-0">
          <span className="block text-ink">{e.description}</span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-muted">
            <Badge tone={ENTRY_TYPES[e.type].tone}>{ENTRY_TYPES[e.type].label}</Badge>
            {e.created_by_name}
          </span>
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (e) => (
        <span
          className={cn("tabular font-semibold whitespace-nowrap", e.amount >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400")}
        >
          {e.amount >= 0 ? "+" : "−"}
          {money(Math.abs(e.amount))}
        </span>
      ),
    },
    { key: "balance", header: "Balance", align: "right", cell: (e) => <span className="tabular whitespace-nowrap text-ink-2">{money(e.balance_after)}</span> },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-surface-2 p-3">
          <p className="text-xs text-muted">Opening balance</p>
          <p className="tabular font-semibold">{money(account.opening_balance)}</p>
        </div>
        <div className="rounded-xl bg-surface-2 p-3">
          <p className="text-xs text-muted">Balance now</p>
          <p className="tabular font-bold">{money(data?.account.balance ?? account.balance)}</p>
        </div>
      </div>
      <Card>
        <DataTable
          columns={columns}
          rows={data?.entries.data}
          loading={isLoading || isFetching}
          rowKey={(e) => e.id}
          dense
          empty={
            <EmptyState icon={<FileText className="h-6 w-6" />} title="No movements yet" description="Payments, expenses and transfers will appear here." />
          }
          footer={<Pagination page={data?.entries} onChange={setPage} />}
        />
      </Card>
    </div>
  );
}
