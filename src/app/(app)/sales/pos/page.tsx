"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Minus, Plus, Printer, ScanBarcode, Store, Trash2, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { http } from "@/lib/api";
import { money, qty } from "@/lib/format";
import { useApiMutation, useBarcodeScanner, useDebounced, usePrintQueue, useScopedQuery } from "@/lib/hooks";
import type { Paginated, Partner, PaymentMethod, SalesOrder } from "@/lib/types";
import { PAYMENT_METHODS } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ErrorBanner, TotalsList, n } from "@/components/documents/parts";
import { ACCOUNTS_KEY } from "@/components/accounts/shared";
import { RollPrintArea } from "@/components/documents/print-area";
import { ProductPicker, type LookupProduct } from "@/components/inventory/product-picker";
import { PosReceipt } from "@/components/sales/pos-receipt";
import { useOpenScannedJob } from "@/components/service/job-scanner";

const INVALIDATE = [["sales-orders"], ["stock"], ["products"], ["dashboard"], ["movements"], ["customers"], ["reports"], ACCOUNTS_KEY];

interface CartLine {
  product: LookupProduct;
  quantity: string;
  unitPrice: string;
}

interface PaymentLine {
  key: number;
  method: PaymentMethod;
  /** Empty on the only payment line means "the whole total". */
  amount: string;
  reference: string;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * The bill as the server will work it out: the bill discount shared across lines by value
 * (the last line takes the rounding), then tax on each discounted line.
 */
function bill(cart: CartLine[], discountInput: string) {
  const grosses = cart.map((line) => round2(n(line.quantity) * n(line.unitPrice)));
  const subtotal = round2(grosses.reduce((sum, gross) => sum + gross, 0));
  const discount = round2(Math.min(Math.max(0, n(discountInput)), subtotal));
  let remaining = discount;
  let tax = 0;
  grosses.forEach((gross, index) => {
    const isLast = index === grosses.length - 1;
    const share = Math.min(isLast || subtotal <= 0 ? remaining : Math.min(remaining, round2((discount * gross) / subtotal)), gross);
    remaining = round2(remaining - share);
    tax += (round2(gross - share) * cart[index].product.tax_rate) / 100;
  });
  return { subtotal, discount, tax: round2(tax), total: round2(subtotal - discount + tax) };
}

export default function PointOfSalePage() {
  const { branch } = useSession();

  if (!branch) {
    return (
      <div className="space-y-6">
        <PageHeader title="Point of sale" breadcrumbs={[{ label: "Sales" }, { label: "Point of sale" }]} />
        <Card>
          <EmptyState
            icon={<Store className="h-6 w-6" />}
            title="Choose a branch to sell from"
            description="Sales at the till take stock from one branch. Pick it in the branch switcher at the top of the page."
          />
        </Card>
      </div>
    );
  }

  return <Till key={branch.id} branchId={branch.id} branchName={branch.name} />;
}

function Till({ branchId, branchName }: { branchId: number; branchName: string }) {
  const openScannedJob = useOpenScannedJob();
  const scanRef = useRef<HTMLInputElement>(null);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discount, setDiscount] = useState("");
  const [customer, setCustomer] = useState<Partner | null>(null);
  const [payments, setPayments] = useState<PaymentLine[]>([{ key: 1, method: "cash", amount: "", reference: "" }]);
  const [lastSale, setLastSale] = useState<{ order: SalesOrder; change: number } | null>(null);
  const { printing, active: printActive, print } = usePrintQueue<"receipt">(true);

  const focusScan = () => setTimeout(() => scanRef.current?.focus(), 0);

  const add = (product: LookupProduct) => {
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id);
      if (existing) return current.map((line) => (line === existing ? { ...line, quantity: String(n(line.quantity) + 1) } : line));
      return [...current, { product, quantity: "1", unitPrice: String(product.sell_price) }];
    });
  };

  // A job slip scanned at the till opens the job to deliver it; anything else is a product.
  const handOffJobSlip = (code: string) => {
    if (!/^JOB-\d+$/i.test(code.trim())) return false;
    void openScannedJob(code);
    return true;
  };

  // Scans arrive here when the cursor is not in a box (e.g. after clicking a button).
  useBarcodeScanner(async (code) => {
    if (handOffJobSlip(code)) return;
    try {
      add(await http.get<LookupProduct>("products/scan", { code, branch_id: branchId }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `No product matches ${code}.`);
    }
  });

  const { subtotal, discount: billDiscount, tax, total } = bill(cart, discount);

  // Money: an empty amount on the only line takes the whole total. Cash beyond the total is change.
  const amounts = payments.map((line) => (payments.length === 1 && line.amount === "" ? total : Math.max(0, n(line.amount))));
  const tendered = round2(amounts.reduce((sum, amount) => sum + amount, 0));
  const cashTendered = round2(payments.reduce((sum, line, index) => sum + (line.method === "cash" ? amounts[index] : 0), 0));
  const change = round2(Math.min(Math.max(0, tendered - total), cashTendered));
  const paid = round2(tendered - change);
  const due = round2(Math.max(0, total - paid));
  const overpaid = round2(tendered - change) > total;

  const problem = cart.length === 0 ? null : overpaid ? "Card and transfer payments add up to more than the total." : due > 0 && !customer ? "Choose the customer to leave a balance due." : null;

  const sale = useApiMutation(
    () => {
      // Take the change out of the cash, last cash line first.
      let changeLeft = change;
      const applied = payments
        .map((line, index) => ({ ...line, value: amounts[index] }))
        .reverse()
        .map((line) => {
          if (line.method !== "cash" || changeLeft <= 0) return line;
          const taken = Math.min(changeLeft, line.value);
          changeLeft = round2(changeLeft - taken);
          return { ...line, value: round2(line.value - taken) };
        })
        .reverse()
        .filter((line) => line.value > 0);

      return http.post<SalesOrder>("pos/sales", {
        branch_id: branchId,
        customer_id: customer?.id ?? null,
        discount: billDiscount,
        items: cart.map((line) => ({ product_id: line.product.id, quantity: n(line.quantity), unit_price: n(line.unitPrice), tax_rate: line.product.tax_rate })),
        payments: applied.map((line) => ({ method: line.method, amount: line.value, reference: line.reference.trim() || null })),
      });
    },
    {
      invalidate: INVALIDATE,
      success: (order) => `${order.number} — ${money(order.total)}`,
      onSuccess: (order) => {
        setLastSale({ order, change });
        print("receipt");
        setCart([]);
        setDiscount("");
        setCustomer(null);
        setPayments([{ key: Date.now(), method: "cash", amount: "", reference: "" }]);
        focusScan();
      },
    },
  );

  const canComplete = cart.length > 0 && !problem && !sale.isPending && cart.every((line) => n(line.quantity) > 0);
  const complete = () => {
    if (canComplete) sale.mutate(undefined);
  };

  // F9 (or Ctrl+Enter) completes the sale from anywhere on the page.
  const completeRef = useRef(complete);
  useEffect(() => {
    completeRef.current = complete;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "F9" || (event.key === "Enter" && (event.ctrlKey || event.metaKey))) {
        event.preventDefault();
        completeRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const setLine = (line: CartLine, patch: Partial<CartLine>) => setCart((current) => current.map((other) => (other === line ? { ...other, ...patch } : other)));
  const setPayment = (line: PaymentLine, patch: Partial<PaymentLine>) => setPayments((current) => current.map((other) => (other === line ? { ...other, ...patch } : other)));

  return (
    <>
      <div className="space-y-6 print:hidden">
        <PageHeader
          title="Point of sale"
          description={`Selling from ${branchName}. Scan products, take payment, print the receipt.`}
          breadcrumbs={[{ label: "Sales" }, { label: "Point of sale" }]}
          actions={
            <ButtonLink href="/sales/orders" variant="secondary">
              Sales history
            </ButtonLink>
          }
        />

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
          <Card className="overflow-hidden">
            <CardBody className="space-y-4">
              <ProductPicker
                inputRef={scanRef}
                autoFocus
                onSelect={add}
                onCode={handOffJobSlip}
                branchId={branchId}
                placeholder="Scan a barcode, or search by name or SKU…"
              />
              {cart.length === 0 ? (
                <EmptyState icon={<ScanBarcode className="h-6 w-6" />} title="Scan a product to start a sale" description="Scanning the same product again adds one more. Scan a job slip to deliver a repair." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead>
                      <tr className="border-b border-line text-left text-[11px] font-semibold tracking-wider text-muted uppercase">
                        <th className="py-2">Item</th>
                        <th className="px-2 py-2 text-center">Qty</th>
                        <th className="px-2 py-2 text-right">Price</th>
                        <th className="px-2 py-2 text-right">Total</th>
                        <th className="w-10" />
                      </tr>
                    </thead>
                    <tbody>
                      {cart.map((line) => {
                        const short = !line.product.allow_negative_stock && n(line.quantity) > line.product.on_hand;
                        return (
                          <tr key={line.product.id} className="border-b border-line last:border-0">
                            <td className="py-2.5 pr-2">
                              <p className="font-medium text-ink">{line.product.name}</p>
                              <p className="font-mono text-[11px] text-muted">{line.product.barcode || line.product.sku}</p>
                              {short && <p className="text-xs font-medium text-red-600">Only {qty(line.product.on_hand, line.product.unit?.short_name)} in stock</p>}
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="flex items-center justify-center gap-1">
                                <button
                                  type="button"
                                  className="rounded-lg p-1.5 text-muted hover:bg-surface-3 hover:text-ink"
                                  aria-label={`One less ${line.product.name}`}
                                  onClick={() => (n(line.quantity) <= 1 ? setCart((c) => c.filter((o) => o !== line)) : setLine(line, { quantity: String(n(line.quantity) - 1) }))}
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <div className="w-14">
                                  <Input
                                    type="number"
                                    min={0}
                                    step="any"
                                    value={line.quantity}
                                    onChange={(e) => setLine(line, { quantity: e.target.value })}
                                    invalid={short}
                                    className="text-center"
                                    aria-label={`Quantity of ${line.product.name}`}
                                  />
                                </div>
                                <button
                                  type="button"
                                  className="rounded-lg p-1.5 text-muted hover:bg-surface-3 hover:text-ink"
                                  aria-label={`One more ${line.product.name}`}
                                  onClick={() => setLine(line, { quantity: String(n(line.quantity) + 1) })}
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                            <td className="px-2 py-2.5">
                              <div className="ml-auto w-24">
                                <Input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={line.unitPrice}
                                  onChange={(e) => setLine(line, { unitPrice: e.target.value })}
                                  className="text-right"
                                  aria-label={`Price of ${line.product.name}`}
                                />
                              </div>
                            </td>
                            <td className="tabular px-2 py-2.5 text-right font-semibold">{money(n(line.quantity) * n(line.unitPrice))}</td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setCart((current) => current.filter((other) => other !== line))}
                                className="rounded-lg p-2 text-muted hover:bg-red-500/10 hover:text-red-600"
                                aria-label={`Remove ${line.product.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardBody>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader title="Payment" description={cart.length ? `${cart.length} item${cart.length === 1 ? "" : "s"}` : "Nothing scanned yet"} />
              <CardBody className="space-y-5 pt-0">
                <CustomerChooser customer={customer} onChange={setCustomer} />

                <TotalsList
                  rows={[
                    { label: "Subtotal", value: money(subtotal) },
                    { label: "Discount", value: billDiscount > 0 ? `−${money(billDiscount)}` : money(0), muted: billDiscount === 0 },
                    ...(tax > 0 ? [{ label: "Tax", value: money(tax) }] : []),
                    { label: "Total", value: money(total), strong: true },
                  ]}
                />

                <label className="flex items-center justify-between gap-3 text-sm text-ink-2">
                  Bill discount
                  <div className="w-32">
                    <Input type="number" min={0} step="any" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" className="text-right" />
                  </div>
                </label>

                <div className="space-y-2">
                  {payments.map((line, index) => {
                    const hint = PAYMENT_METHODS.find((option) => option.value === line.method)?.hint;
                    return (
                      <div key={line.key} className="space-y-1.5 rounded-xl border border-line p-2.5">
                        <div className="flex gap-2">
                          <div className="min-w-0 flex-1">
                            <Select value={line.method} onChange={(e) => setPayment(line, { method: e.target.value as PaymentMethod })} aria-label="Payment method">
                              {PAYMENT_METHODS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <div className="w-32 shrink-0">
                            <Input
                              type="number"
                              min={0}
                              step="any"
                              value={line.amount}
                              placeholder={payments.length === 1 ? String(total) : "0"}
                              onChange={(e) => setPayment(line, { amount: e.target.value })}
                              aria-label="Amount"
                              className="text-right"
                            />
                          </div>
                          {payments.length > 1 && (
                            <button type="button" onClick={() => setPayments((current) => current.filter((other) => other !== line))} className="rounded-lg p-2 text-muted hover:text-red-600" aria-label="Remove payment">
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                        {line.method !== "cash" && (
                          <Input value={line.reference} onChange={(e) => setPayment(line, { reference: e.target.value })} placeholder={hint ?? "Reference"} maxLength={120} aria-label={`Reference for payment ${index + 1}`} />
                        )}
                      </div>
                    );
                  })}
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Plus className="h-3.5 w-3.5" />}
                    onClick={() =>
                      setPayments((current) => [
                        // Splitting: the first line keeps the amount it stood for, the new one takes what is left.
                        ...current.map((line, index) => (current.length === 1 && line.amount === "" ? { ...line, amount: String(amounts[index]) } : line)),
                        { key: Date.now(), method: "mobile_banking", amount: due > 0 ? String(due) : "", reference: "" },
                      ])
                    }
                  >
                    Split payment
                  </Button>
                </div>

                <dl className="space-y-1.5 text-sm">
                  {change > 0 && (
                    <div className="flex justify-between rounded-lg bg-emerald-500/10 px-3 py-2 font-semibold text-emerald-700 dark:text-emerald-300">
                      <dt>Change to give</dt>
                      <dd className="tabular">{money(change)}</dd>
                    </div>
                  )}
                  {due > 0 && cart.length > 0 && (
                    <div className="flex justify-between rounded-lg bg-amber-500/10 px-3 py-2 font-semibold text-amber-700 dark:text-amber-300">
                      <dt>Balance due</dt>
                      <dd className="tabular">{money(due)}</dd>
                    </div>
                  )}
                </dl>

                <ErrorBanner message={problem ?? sale.error?.message} />

                <div className="flex gap-2">
                  <Button variant="secondary" disabled={cart.length === 0 || sale.isPending} onClick={() => (setCart([]), setDiscount(""), setCustomer(null), focusScan())}>
                    Clear
                  </Button>
                  <Button variant="success" size="lg" className="flex-1" disabled={!canComplete} loading={sale.isPending} icon={<CheckCircle2 className="h-4 w-4" />} onClick={complete}>
                    Complete sale · {money(total)}
                  </Button>
                </div>
                <p className="text-center text-xs text-muted">F9 or Ctrl + Enter completes the sale and prints the receipt.</p>
              </CardBody>
            </Card>

            {lastSale && (
              <Card>
                <CardBody className="flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  <div className="min-w-0 flex-1 text-sm">
                    <Link href={`/sales/orders/${lastSale.order.id}`} className="font-mono font-semibold text-brand hover:underline">
                      {lastSale.order.number}
                    </Link>
                    <p className="text-muted">
                      {money(lastSale.order.total)}
                      {lastSale.change > 0 ? ` · change ${money(lastSale.change)}` : ""}
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" icon={<Printer className="h-3.5 w-3.5" />} onClick={() => print("receipt")}>
                    Reprint
                  </Button>
                </CardBody>
              </Card>
            )}
          </div>
        </div>
      </div>

      {printing === "receipt" && lastSale && (
        <RollPrintArea active={printActive}>
          <PosReceipt order={lastSale.order} change={lastSale.change} />
        </RollPrintArea>
      )}
    </>
  );
}

/** Walk-in by default; find a customer by name or mobile number to put the sale on their account. */
function CustomerChooser({ customer, onChange }: { customer: Partner | null; onChange: (customer: Partner | null) => void }) {
  const [term, setTerm] = useState("");
  const search = useDebounced(term.trim(), 250);
  const { data, isFetching } = useScopedQuery(["customers", "pos", search], () => http.get<Paginated<Partner>>("customers", { search, per_page: 6, status: "active" }), {
    enabled: search.length >= 2,
    placeholderData: undefined,
  });

  if (customer) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2">
        <UserRound className="h-4 w-4 text-muted" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="truncate font-medium text-ink">{customer.name}</p>
          {customer.phone && <p className="text-xs text-muted">{customer.phone}</p>}
        </div>
        <button type="button" onClick={() => onChange(null)} className="rounded-lg p-1.5 text-muted hover:text-ink" aria-label="Back to walk-in customer">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="relative">
      <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Walk-in customer — or find by name / mobile" leading={<UserRound className="h-4 w-4" />} />
      {search.length >= 2 && (
        <div className="absolute z-20 mt-1 w-full rounded-xl border border-line bg-surface p-1 shadow-pop">
          {(data?.data ?? []).map((found) => (
            <button
              key={found.id}
              type="button"
              onClick={() => {
                onChange(found);
                setTerm("");
              }}
              className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-brand/[0.07]"
            >
              <span className="truncate font-medium">{found.name}</span>
              <span className="text-xs text-muted">{found.phone}</span>
            </button>
          ))}
          {!data?.data.length && <p className="px-3 py-3 text-center text-xs text-muted">{isFetching ? "Searching…" : "No customer found."}</p>}
        </div>
      )}
    </div>
  );
}
