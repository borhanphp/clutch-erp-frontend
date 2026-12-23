"use client";

import { useState, type FormEvent } from "react";
import { Plus, Receipt, Tags, Trash2, X } from "lucide-react";
import { http } from "@/lib/api";
import { date, money, today } from "@/lib/format";
import { useApiMutation, useDebounced, useScopedQuery, useTransientState } from "@/lib/hooks";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { ConfirmDialog, Modal } from "@/components/ui/overlay";
import { EmptyState, FilterBar, PageHeader, SearchInput } from "@/components/ui/misc";
import { DataTable, Pagination, type Column } from "@/components/ui/table";
import { DateRangePicker, lastDays, ShareBar, type DateRange } from "@/components/reports/shared";
import { ACCOUNTS_KEY, AccountSelect } from "@/components/accounts/shared";
import type { Expense, ExpenseCategory, ExpensesPayload } from "@/components/accounts/types";

function useCategories() {
  return useScopedQuery([...ACCOUNTS_KEY, "expense-categories"], () => http.get<ExpenseCategory[]>("accounts/expense-categories"));
}

export default function ExpensesPage() {
  const [range, setRange] = useState<DateRange>(() => lastDays(30));
  const [categoryId, setCategoryId] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const [editing, setEditing] = useTransientState<Expense | "new" | null>(null);
  const [deleting, setDeleting] = useTransientState<Expense | null>(null);
  const [managing, setManaging] = useTransientState(false);

  const categories = useCategories();
  const { data, isLoading, isFetching } = useScopedQuery([...ACCOUNTS_KEY, "expenses", { range, categoryId, debounced, page }], () =>
    http.get<ExpensesPayload>("accounts/expenses", { date_from: range.from, date_to: range.to, category_id: categoryId, search: debounced, page }),
  );

  const remove = useApiMutation((expense: Expense) => http.delete(`accounts/expenses/${expense.id}`), {
    invalidate: [ACCOUNTS_KEY, ["reports"]],
    success: "Expense deleted",
    onSuccess: () => setDeleting(null),
  });

  const reset =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  const columns: Column<Expense>[] = [
    { key: "date", header: "Date", cell: (e) => <span className="whitespace-nowrap text-ink-2">{date(e.spent_on)}</span> },
    {
      key: "details",
      header: "Expense",
      cell: (e) => (
        <span className="block min-w-0">
          <span className="block font-medium text-ink">{e.category.name}</span>
          <span className="block truncate text-xs text-muted">{[e.payee, e.note].filter(Boolean).join(" · ") || "—"}</span>
        </span>
      ),
    },
    { key: "account", header: "Paid from", cell: (e) => <span className="text-ink-2">{e.account.name}</span>, hideOnMobile: true },
    { key: "branch", header: "Branch", cell: (e) => <span className="text-ink-2">{e.branch.name}</span>, hideOnMobile: true },
    { key: "amount", header: "Amount", align: "right", cell: (e) => <span className="tabular font-semibold">{money(e.amount)}</span> },
    {
      key: "actions",
      header: "",
      align: "right",
      actions: true,
      cell: (e) => (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setDeleting(e);
          }}
          className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-600"
          aria-label="Delete expense"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Expenses"
        description="Rent, salaries, bills and other running costs. Each one comes out of the account it was paid from."
        breadcrumbs={[{ label: "Accounts" }, { label: "Expenses" }]}
        actions={
          <>
            <Button variant="secondary" icon={<Tags className="h-4 w-4" />} onClick={() => setManaging(true)}>
              Categories
            </Button>
            <Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>
              Add expense
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <Card className="min-w-0">
          <FilterBar>
            <DateRangePicker value={range} onChange={reset(setRange)} />
            <Select value={categoryId} onChange={(e) => reset(setCategoryId)(e.target.value)} className="lg:w-48" aria-label="Category">
              <option value="">All categories</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <SearchInput value={search} onChange={reset(setSearch)} placeholder="Search payee or note…" className="lg:w-56" />
          </FilterBar>
          <DataTable
            columns={columns}
            rows={data?.expenses.data}
            loading={isLoading || isFetching}
            rowKey={(e) => e.id}
            onRowClick={(e) => setEditing(e)}
            empty={
              <EmptyState
                icon={<Receipt className="h-6 w-6" />}
                title="No expenses in this period"
                description="Record what the shop spends so profit & loss shows what you really earn."
                action={<Button onClick={() => setEditing("new")}>Add expense</Button>}
              />
            }
            footer={<Pagination page={data?.expenses} onChange={setPage} />}
          />
        </Card>

        <Card className="h-fit">
          <CardHeader title="This period" description={`${date(range.from)} – ${date(range.to)}`} />
          <CardBody className="space-y-4">
            <p className="tabular text-3xl font-bold tracking-tight">{money(data?.total ?? 0)}</p>
            <div className="space-y-3">
              {data?.by_category.map((category) => (
                <div key={category.id}>
                  <div className="mb-1 flex justify-between gap-2 text-sm">
                    <span className="truncate text-ink-2">{category.name}</span>
                    <span className="tabular font-medium">{money(category.total)}</span>
                  </div>
                  <ShareBar value={category.total} total={data.total} />
                </div>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "Add expense" : "Edit expense"} size="lg">
        {editing !== null && (
          <ExpenseForm key={editing === "new" ? "new" : editing.id} expense={editing === "new" ? null : editing} onDone={() => setEditing(null)} />
        )}
      </Modal>
      <Modal open={managing} onClose={() => setManaging(false)} title="Expense categories">
        {managing && <CategoryManager />}
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        title="Delete this expense?"
        message={
          deleting
            ? `${deleting.category.name} of ${money(deleting.amount)} on ${date(deleting.spent_on)}. The money goes back into ${deleting.account.name}.`
            : ""
        }
        confirmLabel="Delete"
        loading={remove.isPending}
      />
    </div>
  );
}

function ExpenseForm({ expense, onDone }: { expense: Expense | null; onDone: () => void }) {
  const { company, branch } = useSession();
  const categories = useCategories();
  const [form, setForm] = useState({
    expense_category_id: expense ? String(expense.expense_category_id) : "",
    money_account_id: expense ? String(expense.money_account_id) : "",
    branch_id: String(expense?.branch_id ?? branch?.id ?? company.branches[0]?.id ?? ""),
    amount: expense ? String(expense.amount) : "",
    spent_on: expense?.spent_on ?? today(),
    payee: expense?.payee ?? "",
    reference: expense?.reference ?? "",
    note: expense?.note ?? "",
  });
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const save = useApiMutation(
    () => {
      const body = {
        ...form,
        expense_category_id: Number(form.expense_category_id) || null,
        money_account_id: Number(form.money_account_id) || null,
        branch_id: Number(form.branch_id) || null,
        amount: Number(form.amount),
        payee: form.payee || null,
        reference: form.reference || null,
        note: form.note || null,
      };
      return expense ? http.put(`accounts/expenses/${expense.id}`, body) : http.post("accounts/expenses", body);
    },
    { invalidate: [ACCOUNTS_KEY, ["reports"]], success: expense ? "Expense saved" : "Expense added", onSuccess: onDone },
  );
  const err = (field: string) => save.error?.field(field);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(undefined);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormGrid>
        <Field label="Category" required error={err("expense_category_id")}>
          {(id) => (
            <Select
              id={id}
              value={form.expense_category_id}
              onChange={(e) => set("expense_category_id")(e.target.value)}
              invalid={!!err("expense_category_id")}
            >
              <option value="">Choose…</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Amount" required error={err("amount")}>
          {(id) => (
            <Input id={id} type="number" min="0.01" step="0.01" value={form.amount} onChange={(e) => set("amount")(e.target.value)} invalid={!!err("amount")} />
          )}
        </Field>
        <Field label="Paid from" required error={err("money_account_id")}>
          {(id) => <AccountSelect id={id} value={form.money_account_id} onChange={set("money_account_id")} invalid={!!err("money_account_id")} />}
        </Field>
        <Field label="Date" required error={err("spent_on")}>
          {(id) => <Input id={id} type="date" max={today()} value={form.spent_on} onChange={(e) => set("spent_on")(e.target.value)} />}
        </Field>
        <Field label="Branch" required error={err("branch_id")}>
          {(id) => (
            <Select id={id} value={form.branch_id} onChange={(e) => set("branch_id")(e.target.value)}>
              {company.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Paid to" error={err("payee")}>
          {(id) => <Input id={id} value={form.payee} onChange={(e) => set("payee")(e.target.value)} placeholder="e.g. Landlord, DESCO" />}
        </Field>
      </FormGrid>
      <Field label="Reference" error={err("reference")}>
        {(id) => <Input id={id} value={form.reference} onChange={(e) => set("reference")(e.target.value)} placeholder="Bill or receipt no." />}
      </Field>
      <Field label="Note" error={err("note")}>
        {(id) => <Textarea id={id} rows={2} value={form.note} onChange={(e) => set("note")(e.target.value)} />}
      </Field>
      <div className="flex justify-end gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={save.isPending}>
          {expense ? "Save" : "Add expense"}
        </Button>
      </div>
    </form>
  );
}

function CategoryManager() {
  const categories = useCategories();
  const [name, setName] = useState("");
  const add = useApiMutation(() => http.post("accounts/expense-categories", { name }), {
    invalidate: [ACCOUNTS_KEY],
    success: "Category added",
    onSuccess: () => setName(""),
  });
  const remove = useApiMutation((category: ExpenseCategory) => http.delete(`accounts/expense-categories/${category.id}`), {
    invalidate: [ACCOUNTS_KEY],
    success: "Category deleted",
  });

  return (
    <div className="space-y-4">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          add.mutate(undefined);
        }}
        className="flex gap-2"
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category, e.g. Staff food"
          invalid={!!add.error?.field("name")}
          className="flex-1"
        />
        <Button type="submit" loading={add.isPending} disabled={!name.trim()}>
          Add
        </Button>
      </form>
      {add.error?.field("name") && <p className="text-xs font-medium text-red-500">{add.error.field("name")}</p>}
      <ul className="divide-y divide-line rounded-xl border border-line">
        {categories.data?.map((category) => (
          <li key={category.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="text-ink">{category.name}</span>
            <span className="flex items-center gap-2 text-xs text-muted">
              {category.expenses_count ?? 0} expenses
              {!category.expenses_count && (
                <button
                  type="button"
                  onClick={() => remove.mutate(category)}
                  className="rounded-md p-1 hover:bg-red-500/10 hover:text-red-600"
                  aria-label={`Delete ${category.name}`}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
