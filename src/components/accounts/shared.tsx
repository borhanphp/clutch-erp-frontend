"use client";

import { useState, type FormEvent } from "react";
import { Banknote, Landmark, Smartphone, type LucideIcon } from "lucide-react";
import { http } from "@/lib/api";
import { money, today } from "@/lib/format";
import { useApiMutation, useScopedQuery } from "@/lib/hooks";
import type { PaymentMethod } from "@/lib/types";
import { cn, PAYMENT_METHODS } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import type { MoneyAccount, MoneyAccountsPayload, MoneyAccountType, Payable, Receivable } from "./types";

export const ACCOUNT_TYPES: Record<MoneyAccountType, { label: string; icon: LucideIcon; tone: string }> = {
  cash: { label: "Cash", icon: Banknote, tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  bank: { label: "Bank", icon: Landmark, tone: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
  mobile_banking: { label: "Mobile banking", icon: Smartphone, tone: "bg-pink-500/10 text-pink-600 dark:text-pink-400" },
};

/** Every query and screen in the accounts section starts with this key, so one invalidation refreshes them all. */
export const ACCOUNTS_KEY = ["accounts"];

export function AccountIcon({ type, className }: { type: MoneyAccountType; className?: string }) {
  const { icon: Icon, tone } = ACCOUNT_TYPES[type];
  return (
    <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-lg", tone, className)}>
      <Icon className="h-[18px] w-[18px]" />
    </span>
  );
}

export function useMoneyAccounts() {
  return useScopedQuery([...ACCOUNTS_KEY, "money"], () => http.get<MoneyAccountsPayload>("accounts/money-accounts"));
}

/** A picker of the active accounts with their balances. With `automatic`, an empty choice lets the server pick by payment method. */
export function AccountSelect({
  id,
  value,
  onChange,
  invalid,
  automatic,
  exclude,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  automatic?: string;
  exclude?: number;
}) {
  const { data } = useMoneyAccounts();
  const accounts = (data?.accounts ?? []).filter((account) => account.is_active && account.id !== exclude);

  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} invalid={invalid}>
      <option value="">{automatic ?? "Choose an account…"}</option>
      {(Object.keys(ACCOUNT_TYPES) as MoneyAccountType[]).map((type) => {
        const group = accounts.filter((account) => account.type === type);
        return group.length ? (
          <optgroup key={type} label={ACCOUNT_TYPES[type].label}>
            {group.map((account: MoneyAccount) => (
              <option key={account.id} value={account.id}>
                {account.name} · {money(account.balance)}
              </option>
            ))}
          </optgroup>
        ) : null;
      })}
    </Select>
  );
}

/** Take a payment towards what a customer still owes on a sale or a repair. */
export function ReceiveDueModal({ row, onClose }: { row: Receivable | null; onClose: () => void }) {
  return (
    <Modal open={row !== null} onClose={onClose} title="Receive payment" description={row ? `${row.number} · ${row.customer_name}` : undefined}>
      {row && <ReceiveDueForm key={`${row.type}-${row.id}`} row={row} onDone={onClose} />}
    </Modal>
  );
}

function ReceiveDueForm({ row, onDone }: { row: Receivable; onDone: () => void }) {
  const [form, setForm] = useState({ amount: String(row.due), method: "cash" as PaymentMethod, money_account_id: "", reference: "" });
  const save = useApiMutation(
    () =>
      http.post(`accounts/receivables/${row.type}/${row.id}/collect`, {
        amount: Number(form.amount),
        method: form.method,
        money_account_id: form.money_account_id ? Number(form.money_account_id) : null,
        reference: form.reference || null,
      }),
    { invalidate: [ACCOUNTS_KEY, ["sales-orders"], ["service-jobs"], ["reports"]], success: "Payment received", onSuccess: onDone },
  );
  const err = (field: string) => save.error?.field(field);
  const hint = PAYMENT_METHODS.find((option) => option.value === form.method)?.hint;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-2 p-3 text-sm">
        <Figure label="Bill" value={money(row.total)} />
        <Figure label="Paid" value={money(row.paid)} />
        <Figure label="Still owed" value={money(row.due)} strong />
      </div>
      <FormGrid>
        <Field label="Amount" required error={err("amount")}>
          {(id) => (
            <Input
              id={id}
              type="number"
              min="0.01"
              step="0.01"
              max={row.due}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              invalid={!!err("amount")}
              autoFocus
            />
          )}
        </Field>
        <Field label="Paid by" required>
          {(id) => (
            <Select id={id} value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value as PaymentMethod })}>
              {PAYMENT_METHODS.map((method) => (
                <option key={method.value} value={method.value}>
                  {method.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field
          label="Into account"
          error={err("money_account_id")}
          hint="Automatic puts cash in this branch's cash drawer, card in the bank, bKash/Nagad in mobile banking."
        >
          {(id) => (
            <AccountSelect
              id={id}
              value={form.money_account_id}
              onChange={(value) => setForm({ ...form, money_account_id: value })}
              automatic="Automatic (by how it was paid)"
            />
          )}
        </Field>
        <Field label="Reference" error={err("reference")}>
          {(id) => <Input id={id} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder={hint ?? "Optional"} />}
        </Field>
      </FormGrid>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          Receive {form.amount ? money(Number(form.amount)) : ""}
        </Button>
      </div>
    </form>
  );
}

/** Pay a supplier towards a purchase order. */
export function PaySupplierModal({ row, onClose }: { row: Payable | null; onClose: () => void }) {
  return (
    <Modal open={row !== null} onClose={onClose} title="Pay supplier" description={row ? `${row.number} · ${row.supplier_name}` : undefined}>
      {row && <PaySupplierForm key={row.id} row={row} onDone={onClose} />}
    </Modal>
  );
}

function PaySupplierForm({ row, onDone }: { row: Payable; onDone: () => void }) {
  const [form, setForm] = useState({ amount: String(row.due), money_account_id: "", paid_on: today(), reference: "", note: "" });
  const save = useApiMutation(
    () =>
      http.post(`accounts/payables/${row.id}/pay`, {
        amount: Number(form.amount),
        money_account_id: form.money_account_id ? Number(form.money_account_id) : null,
        paid_on: form.paid_on,
        reference: form.reference || null,
        note: form.note || null,
      }),
    { invalidate: [ACCOUNTS_KEY, ["purchase-orders"], ["reports"]], success: "Supplier payment saved", onSuccess: onDone },
  );
  const err = (field: string) => save.error?.field(field);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface-2 p-3 text-sm">
        <Figure label="Order total" value={money(row.total)} />
        <Figure label="Paid" value={money(row.paid)} />
        <Figure label="Still owed" value={money(row.due)} strong />
      </div>
      <FormGrid>
        <Field label="Amount" required error={err("amount")}>
          {(id) => (
            <Input
              id={id}
              type="number"
              min="0.01"
              step="0.01"
              max={row.due}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              invalid={!!err("amount")}
              autoFocus
            />
          )}
        </Field>
        <Field label="Paid from" required error={err("money_account_id")}>
          {(id) => (
            <AccountSelect
              id={id}
              value={form.money_account_id}
              onChange={(value) => setForm({ ...form, money_account_id: value })}
              invalid={!!err("money_account_id")}
            />
          )}
        </Field>
        <Field label="Date" required error={err("paid_on")}>
          {(id) => <Input id={id} type="date" max={today()} value={form.paid_on} onChange={(e) => setForm({ ...form, paid_on: e.target.value })} />}
        </Field>
        <Field label="Reference" error={err("reference")}>
          {(id) => (
            <Input id={id} value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Cheque no., transfer ID…" />
          )}
        </Field>
      </FormGrid>
      <Field label="Note" error={err("note")}>
        {(id) => <Textarea id={id} rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />}
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          Pay {form.amount ? money(Number(form.amount)) : ""}
        </Button>
      </div>
    </form>
  );
}

function Figure({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-muted">{label}</p>
      <p className={cn("tabular truncate", strong ? "font-bold text-ink" : "font-medium text-ink-2")}>{value}</p>
    </div>
  );
}
