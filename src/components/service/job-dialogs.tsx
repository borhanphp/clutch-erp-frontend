"use client";

import { useState } from "react";
import { Ban, PackageCheck, ReceiptText, Undo2 } from "lucide-react";
import { money } from "@/lib/format";
import type { PaymentMethod, ServiceJob } from "@/lib/types";
import { PAYMENT_METHODS } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/overlay";
import { ErrorBanner, TotalsList, n } from "@/components/documents/parts";

/** Money given back to the customer, and how. */
export interface RefundBody {
  refund: number;
  method: PaymentMethod;
  reference: string | null;
}

export interface DeliverBody extends RefundBody {
  payment: number;
  discount: number;
}

interface DialogProps<TBody> {
  job: ServiceJob;
  open: boolean;
  onClose: () => void;
  onConfirm: (body: TBody) => void;
  loading: boolean;
  error?: string;
}

/** How money was paid or given back, with a reference for anything but cash. */
export function MethodFields({
  label,
  method,
  onMethod,
  reference,
  onReference,
}: {
  label: string;
  method: PaymentMethod;
  onMethod: (method: PaymentMethod) => void;
  reference: string;
  onReference: (reference: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <Field label={label}>
        {(id) => (
          <Select id={id} value={method} onChange={(e) => onMethod(e.target.value as PaymentMethod)}>
            {PAYMENT_METHODS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {method !== "cash" && (
        <Field label="Reference" hint={PAYMENT_METHODS.find((option) => option.value === method)?.hint}>
          {(id) => <Input id={id} value={reference} onChange={(e) => onReference(e.target.value)} maxLength={120} />}
        </Field>
      )}
    </div>
  );
}

/** The amount and method of a refund, starting from everything owed, the way the advance was paid. */
function useRefund(job: ServiceJob, owed: number) {
  const [amount, setAmount] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>(job.advance_method);
  const [reference, setReference] = useState("");
  const value = amount ?? String(owed);
  const left = Math.round((owed - n(value)) * 100) / 100;

  return {
    body: { refund: n(value), method, reference: method === "cash" ? null : reference.trim() || null },
    tooMuch: left < 0,
    fields: (
      <>
        <Field
          label="Give back to customer"
          error={left < 0 ? `Only ${money(owed)} is owed to the customer` : undefined}
          hint={left > 0 ? `${money(left)} will still be owed to the customer` : "Everything is given back"}
        >
          {(id) => <Input id={id} type="number" min={0} max={owed} step="any" value={value} onChange={(e) => setAmount(e.target.value)} invalid={left < 0} />}
        </Field>
        {n(value) > 0 && <MethodFields label="Given back by" method={method} onMethod={setMethod} reference={reference} onReference={setReference} />}
      </>
    ),
  };
}

export function RefundDialog({ job, open, onClose, onConfirm, loading, error }: DialogProps<RefundBody>) {
  const refund = useRefund(job, job.credit_due);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Give money back"
      description={`${job.number} · ${job.customer_name}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Close
          </Button>
          <Button loading={loading} disabled={refund.tooMuch || refund.body.refund <= 0} icon={<Undo2 className="h-4 w-4" />} onClick={() => onConfirm(refund.body)}>
            Record refund
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TotalsList rows={[{ label: "Owed to customer", value: money(job.credit_due), strong: true }]} />
        {refund.fields}
        <ErrorBanner message={error} />
      </div>
    </Modal>
  );
}

export function CancelJobDialog({ job, open, onClose, onConfirm, loading, error }: DialogProps<RefundBody | undefined>) {
  const refund = useRefund(job, job.advance_paid);
  const hasAdvance = job.advance_paid > 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Cancel this job?"
      description={`${job.number} · ${job.customer_name}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Keep job
          </Button>
          <Button
            variant="danger"
            loading={loading}
            disabled={hasAdvance && refund.tooMuch}
            icon={<Ban className="h-4 w-4" />}
            onClick={() => onConfirm(hasAdvance ? refund.body : undefined)}
          >
            {hasAdvance && refund.body.refund > 0 ? "Cancel job & refund" : "Cancel job"}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm text-ink-2">
        <p>
          Use this when the customer takes the device back without a repair.{" "}
          {job.status === "ready" && job.items?.length ? "The parts used go back into stock." : "No parts will be taken from stock."}
        </p>
        {hasAdvance && (
          <>
            <TotalsList rows={[{ label: "Advance paid", value: money(job.advance_paid), strong: true }]} />
            {refund.fields}
          </>
        )}
        <ErrorBanner message={error} />
      </div>
    </Modal>
  );
}

/** Finish the repair. When nothing is billed yet, ask whether to charge the estimate or nothing. */
export function CompleteDialog({ job, open, onClose, onConfirm, loading, error }: DialogProps<{ charge_estimate?: boolean }>) {
  const parts = job.items?.length ?? 0;
  const estimate = job.estimated_cost ?? 0;
  const unbilled = job.parts_total + job.service_charge <= 0;
  const asks = unbilled && estimate > 0;
  const [charge, setCharge] = useState<"estimate" | "free" | null>(job.free_repair ? "free" : null);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Mark as ready for pickup?"
      description={`${job.number} · ${job.customer_name}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            loading={loading}
            disabled={asks && charge === null}
            icon={<PackageCheck className="h-4 w-4" />}
            onClick={() => onConfirm(asks ? { charge_estimate: charge === "estimate" } : {})}
          >
            Mark ready
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm text-ink-2">
        {parts > 0 && (
          <p>
            {parts} part{parts === 1 ? "" : "s"} will be deducted from <strong>{job.branch?.name}</strong> stock.
          </p>
        )}
        {asks ? (
          <fieldset className="space-y-2">
            <legend className="mb-2">Nothing is billed yet. What should the customer pay?</legend>
            {(
              [
                ["estimate", `Charge the estimate, ${money(estimate)}`],
                ["free", "Free repair, charge nothing"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 font-medium text-ink has-checked:border-brand/40 has-checked:bg-brand/[0.06]">
                <input type="radio" name="charge" value={value} checked={charge === value} onChange={() => setCharge(value)} className="accent-[var(--brand)]" />
                {label}
              </label>
            ))}
            <p className="text-xs text-muted">For any other amount, close this and use Update job to set the service charge.</p>
          </fieldset>
        ) : (
          <p>
            The bill is <strong>{money(job.total)}</strong>. If it turns out to be wrong, you can reopen the job until it is delivered.
          </p>
        )}
        <ErrorBanner message={error} />
      </div>
    </Modal>
  );
}

export function DeliverDialog({ job, open, onClose, onConfirm, loading, error }: DialogProps<DeliverBody>) {
  const [discount, setDiscount] = useState(String(job.discount || ""));
  const [payment, setPayment] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");

  const subtotal = job.parts_total + job.service_charge;
  const total = subtotal - Math.min(n(discount), subtotal);
  const difference = Math.round((total - job.advance_paid) * 100) / 100;
  const owed = Math.max(0, difference);
  const credit = Math.max(0, -difference);
  const refund = useRefund(job, credit);
  const paying = payment ?? String(owed);
  const remaining = owed - n(paying);

  const confirm = () =>
    onConfirm(
      credit > 0
        ? { payment: 0, discount: n(discount), ...refund.body }
        : { payment: n(paying), discount: n(discount), refund: 0, method, reference: method === "cash" ? null : reference.trim() || null },
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Deliver device"
      description={`${job.number} · ${job.customer_name}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="success" loading={loading} disabled={credit > 0 && refund.tooMuch} icon={<ReceiptText className="h-4 w-4" />} onClick={confirm}>
            Deliver & print receipt
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TotalsList
          rows={[
            { label: "Parts + service", value: money(subtotal) },
            { label: "Total after discount", value: money(total) },
            { label: "Advance paid", value: `−${money(job.advance_paid)}`, muted: job.advance_paid === 0 },
            credit > 0 ? { label: "Give back to customer", value: money(credit), strong: true } : { label: "To collect", value: money(owed), strong: true },
          ]}
        />
        {credit > 0 && (
          <p className="rounded-xl bg-amber-500/10 px-4 py-2.5 text-sm font-medium text-amber-700 dark:text-amber-400">
            The advance is more than the bill. Give the customer {money(credit)} back.
          </p>
        )}
        <Field label="Discount">
          {(id) => <Input id={id} type="number" min={0} step="any" value={discount} onChange={(e) => setDiscount(e.target.value)} />}
        </Field>
        {credit > 0 ? (
          refund.fields
        ) : (
          <>
            <Field label="Amount received" hint={remaining > 0.005 ? `${money(remaining)} left unpaid` : owed > 0 ? "Paid in full" : "Nothing to collect"}>
              {(id) => <Input id={id} type="number" min={0} step="any" value={paying} onChange={(e) => setPayment(e.target.value)} />}
            </Field>
            {n(paying) > 0 && <MethodFields label="Paid by" method={method} onMethod={setMethod} reference={reference} onReference={setReference} />}
          </>
        )}
        <ErrorBanner message={error} />
      </div>
    </Modal>
  );
}
