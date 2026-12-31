import type { Paginated, PaymentMethod } from "@/lib/types";

export type MoneyAccountType = "cash" | "bank" | "mobile_banking";

export interface MoneyAccount {
  id: number;
  name: string;
  type: MoneyAccountType;
  account_number: string | null;
  branch_id: number | null;
  branch: { id: number; name: string } | null;
  opening_balance: number;
  is_active: boolean;
  balance: number;
}

export interface MoneyAccountsPayload {
  accounts: MoneyAccount[];
  total: number;
}

export type AccountEntryType = "customer_payment" | "customer_refund" | "supplier_payment" | "expense" | "transfer" | "deposit" | "withdrawal";

export interface AccountEntry {
  id: number;
  entry_date: string;
  type: AccountEntryType;
  amount: number;
  description: string;
  balance_after: number;
  created_by_name: string | null;
}

export interface StatementPayload {
  account: { id: number; name: string; type: MoneyAccountType; opening_balance: number; balance: number };
  entries: Paginated<AccountEntry>;
}

export interface ExpenseCategory {
  id: number;
  name: string;
  expenses_count?: number;
}

export interface Expense {
  id: number;
  branch_id: number;
  expense_category_id: number;
  money_account_id: number;
  amount: number;
  spent_on: string;
  payee: string | null;
  reference: string | null;
  note: string | null;
  category: { id: number; name: string };
  account: { id: number; name: string; type: MoneyAccountType };
  branch: { id: number; name: string };
  creator?: { id: number; name: string } | null;
}

export interface ExpensesPayload {
  expenses: Paginated<Expense>;
  total: number;
  by_category: { id: number; name: string; total: number }[];
}

export interface Receivable {
  type: "sales_order" | "service_job";
  id: number;
  number: string;
  billed_at: string | null;
  customer_id: number | null;
  customer_name: string;
  customer_phone: string | null;
  branch_name: string;
  total: number;
  paid: number;
  due: number;
}

export interface Payable {
  id: number;
  number: string;
  status: string;
  order_date: string;
  supplier_reference: string | null;
  supplier_id: number;
  supplier_name: string;
  branch_name: string;
  total: number;
  paid: number;
  due: number;
}

export interface DuesPayload<T> {
  rows: T[];
  total: number;
  by_customer?: { name: string; count: number; due: number }[];
  by_supplier?: { name: string; count: number; due: number }[];
}

export interface ProfitLoss {
  from: string;
  to: string;
  /** All before tax. Returns is a positive amount taken off. */
  income: {
    sales: number;
    sales_count: number;
    sales_tax: number;
    returns: number;
    returns_count: number;
    repairs: number;
    repairs_count: number;
    repairs_tax: number;
    total: number;
    tax_collected: number;
  };
  cost_of_goods: { sales: number; repairs: number; total: number };
  gross_profit: number;
  gross_margin: number | null;
  /** Stock written off (negative) or found (positive). */
  stock_adjustments: { by_reason: { reason: string; amount: number }[]; total: number };
  expenses: { by_category: { name: string; amount: number }[]; total: number };
  net_profit: number;
  net_margin: number | null;
}

/** Which kind of account money paid this way lands in when none is chosen. */
export const METHOD_ACCOUNT_TYPE: Record<PaymentMethod, MoneyAccountType> = {
  cash: "cash",
  other: "cash",
  card: "bank",
  bank_transfer: "bank",
  cheque: "bank",
  mobile_banking: "mobile_banking",
};
