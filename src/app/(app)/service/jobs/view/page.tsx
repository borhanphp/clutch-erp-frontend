"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Ban, Building2, CircleDollarSign, Hammer, PackageCheck, Pencil, Printer, ReceiptText, Smartphone, Tag, Trash2, UserRound, Wrench } from "lucide-react";
import { http } from "@/lib/api";
import { date, dateTime, money, qty } from "@/lib/format";
import { useApiMutation, usePermissions, usePrintQueue, useScopedQuery, useTransientState } from "@/lib/hooks";
import type { PaymentMethod, ServiceJob } from "@/lib/types";
import { ACCESSORIES, PAYMENT_METHODS, paymentMethodLabel } from "@/lib/utils";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, ServiceStatusBadge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/misc";
import { ConfirmDialog, Modal } from "@/components/ui/overlay";
import { DocumentSkeleton, ErrorBanner, InfoCard, InfoLine, StatusStepper, Timeline, TotalsList, n, type TimelineEvent } from "@/components/documents/parts";
import { JobReceipt, type ReceiptCopy } from "@/components/service/job-receipt";
import { DeviceTag } from "@/components/service/device-tag";
import { useServiceJobScanner } from "@/components/service/job-scanner";
import { useProductScan } from "@/components/catalog/product-scan";
import { ScanField } from "@/components/ui/scan-field";
import { LabelPrintArea } from "@/components/documents/print-area";

type Confirm = "delete" | "cancel" | "start" | "complete" | "deliver" | null;

/** The A4 receiving copy or delivery receipt, or the device tag on the roll or a sticker. */
type PrintLayout = ReceiptCopy | "tag";

const PRINT_LAYOUTS: string[] = ["receiving", "delivery", "tag"];

interface DeliverBody {
  payment: number;
  discount: number;
  method: PaymentMethod;
  reference: string | null;
}

const INVALIDATE = [["service-jobs"], ["stock"], ["dashboard"], ["movements"], ["products"], ["customers"]];

// The job id travels in the query string (?id=) rather than a [id] segment, so the page is a
// fixed route and the dev server needs no static-paths worker to serve it.
export default function ServiceJobPage() {
  return (
    <Suspense fallback={<DocumentSkeleton />}>
      <ServiceJobView />
    </Suspense>
  );
}

function ServiceJobView() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";
  const router = useRouter();
  const permissions = usePermissions();
  const [confirm, setConfirm] = useTransientState<Confirm>(null);
  const {
    data: job,
    error,
    isLoading,
  } = useScopedQuery(["service-jobs", "detail", id], () => http.get<ServiceJob>(`service-jobs/${id}`), {
    placeholderData: undefined,
  });
  // A scan opens the job it belongs to; a product barcode or SKU shows that product instead.
  const productScan = useProductScan({ branchId: job?.branch_id });
  useServiceJobScanner(true, productScan.lookup);
  const jobLoaded = job !== undefined && String(job.id) === id;
  const { printing, active: printActive, print } = usePrintQueue<PrintLayout>(jobLoaded);

  // Arriving with ?print=receiving,tag (from the intake form) prints those straight away. This
  // page is one instance reused for every job (and kept while you are elsewhere), so the request
  // is read whenever the URL carries a new one, not only when the page is first created.
  const printParam = searchParams.get("print");
  const printKey = printParam ? `${id}:${printParam}` : null;
  const [handledPrintKey, setHandledPrintKey] = useState<string | null>(null);
  if (printKey !== handledPrintKey) {
    setHandledPrintKey(printKey);
    const layouts = (printParam ?? "").split(",").filter((layout): layout is PrintLayout => PRINT_LAYOUTS.includes(layout));
    if (layouts.length) print(...layouts);
  }

  // Scanning a slip of a job that is ready arrives with ?action=deliver: the payment dialog opens.
  const wantsDeliver = searchParams.get("action") === "deliver";
  const deliverOpen = confirm === "deliver" || (wantsDeliver && job?.status === "ready");

  useEffect(() => {
    if (jobLoaded && printParam) router.replace(`/service/jobs/view?id=${id}${wantsDeliver ? "&action=deliver" : ""}`);
  }, [jobLoaded, printParam, wantsDeliver, id, router]);

  const closeDeliver = () => {
    setConfirm(null);
    if (wantsDeliver) router.replace(`/service/jobs/view?id=${id}`);
  };

  const action = useApiMutation((path: "start" | "complete" | "cancel") => http.post<ServiceJob>(`service-jobs/${id}/${path}`), {
    invalidate: INVALIDATE,
    success: (result, path) =>
      path === "start" ? `${result.number} is now in repair` : path === "complete" ? `${result.number} is ready for pickup` : `${result.number} cancelled`,
    onSuccess: () => setConfirm(null),
  });

  const deliver = useApiMutation((body: DeliverBody) => http.post<ServiceJob>(`service-jobs/${id}/deliver`, body), {
    invalidate: INVALIDATE,
    success: (result) => `${result.number} delivered`,
    onSuccess: () => {
      closeDeliver();
      print("delivery");
    },
  });

  const remove = useApiMutation(() => http.delete(`service-jobs/${id}`), {
    invalidate: INVALIDATE,
    success: "Job deleted",
    onSuccess: () => router.push("/service/jobs"),
  });

  if (isLoading) return <DocumentSkeleton />;
  if (error || !job) return <ErrorBanner message={error?.message ?? "Service job not found."} />;

  const items = job.items ?? [];
  const editable = ["received", "in_progress"].includes(job.status);
  const stepIndex = { received: 0, in_progress: 1, ready: 2, delivered: 3, cancelled: 0 }[job.status];
  const device = [job.device_brand, job.device_model].filter(Boolean).join(" ");
  const accessoryLabels = ACCESSORIES.filter((a) => job.accessories?.includes(a.value as never)).map((a) =>
    a.value === "other" && job.accessories_note ? `Other: ${job.accessories_note}` : a.label,
  );
  const profit = job.total - job.cost_total;
  const deliveryPayments = job.payments?.filter((payment) => payment.kind !== "due") ?? [];

  return (
    <>
      <div className="space-y-6 print:hidden">
        <PageHeader
          title={<span className="font-mono">{job.number}</span>}
          meta={<ServiceStatusBadge status={job.status} />}
          description={`${job.customer_name} · ${device} · ${job.branch?.name ?? ""}`}
          breadcrumbs={[{ label: "Service" }, { label: "Service jobs", href: "/service/jobs" }, { label: job.number }]}
          actions={
            <>
              <ScanField onScan={(code) => productScan.lookup(code)} placeholder="Scan product barcode…" className="w-full sm:w-60" />
              <Button variant="ghost" icon={<Printer className="h-4 w-4" />} onClick={() => print("receiving")}>
                Receiving copy
              </Button>
              <Button variant="ghost" icon={<Tag className="h-4 w-4" />} onClick={() => print("tag")}>
                Barcode sticker
              </Button>
              {job.status === "delivered" && (
                <Button variant="secondary" icon={<ReceiptText className="h-4 w-4" />} onClick={() => print("delivery")}>
                  Delivery receipt
                </Button>
              )}
              {job.status === "received" && permissions.manageInventory && (
                <Button variant="ghost" className="text-red-600 hover:bg-red-500/10" icon={<Trash2 className="h-4 w-4" />} onClick={() => setConfirm("delete")}>
                  Delete
                </Button>
              )}
              {editable && permissions.manageInventory && (
                <Button variant="secondary" icon={<Ban className="h-4 w-4" />} onClick={() => setConfirm("cancel")}>
                  Cancel job
                </Button>
              )}
              {editable && (
                <ButtonLink href={`/service/jobs/edit?id=${job.id}`} variant="secondary" icon={<Pencil className="h-4 w-4" />}>
                  Update job
                </ButtonLink>
              )}
              {job.status === "received" && (
                <Button variant="secondary" icon={<Hammer className="h-4 w-4" />} onClick={() => setConfirm("start")}>
                  Start repair
                </Button>
              )}
              {editable && (
                <Button icon={<PackageCheck className="h-4 w-4" />} onClick={() => setConfirm("complete")}>
                  Mark ready
                </Button>
              )}
              {job.status === "ready" && (
                <Button variant="success" icon={<CircleDollarSign className="h-4 w-4" />} onClick={() => setConfirm("deliver")}>
                  Deliver & take payment
                </Button>
              )}
            </>
          }
        />

        <Card>
          <CardBody className="pt-5">
            <StatusStepper
              cancelled={job.status === "cancelled"}
              current={stepIndex}
              steps={[
                { key: "received", label: "Received", description: date(job.received_date) },
                { key: "in_progress", label: "In repair", description: job.started_at ? date(job.started_at) : "On the bench" },
                { key: "ready", label: "Ready", description: job.completed_at ? date(job.completed_at) : "Parts deducted from stock" },
                { key: "delivered", label: "Delivered", description: job.delivered_at ? date(job.delivered_at) : "Handed back & paid" },
              ]}
            />
            {job.status === "cancelled" && (
              <p className="mt-4 rounded-xl bg-red-500/5 px-4 py-2.5 text-sm font-medium text-red-600 dark:text-red-400">
                This job was cancelled. No parts were taken from stock
                {job.advance_paid > 0 ? ` — remember to refund the advance of ${money(job.advance_paid)}` : ""}.
              </p>
            )}
            <ErrorBanner message={action.error?.message} />
          </CardBody>
        </Card>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <Card>
              <CardHeader title="Device & complaint" description="As recorded on the receiving copy." icon={<Smartphone className="h-4.5 w-4.5" />} />
              <CardBody className="space-y-4 text-sm">
                <div className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
                  <InfoLine label="Brand / model">{device}</InfoLine>
                  <InfoLine label="IMEI 1">{job.imei_1 && <span className="font-mono">{job.imei_1}</span>}</InfoLine>
                  <InfoLine label="IMEI 2">{job.imei_2 && <span className="font-mono">{job.imei_2}</span>}</InfoLine>
                </div>
                <div>
                  <p className="mb-1.5 text-muted">Accessories received</p>
                  <div className="flex flex-wrap gap-1.5">
                    {accessoryLabels.length ? (
                      accessoryLabels.map((label) => (
                        <Badge key={label} tone="brand">
                          {label}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-muted italic">None</span>
                    )}
                  </div>
                </div>
                <div>
                  <p className="mb-1 text-muted">Problem / customer complaint</p>
                  <p className="whitespace-pre-line text-ink">{job.problem}</p>
                </div>
                {job.condition_notes && (
                  <div>
                    <p className="mb-1 text-muted">Physical condition / remarks</p>
                    <p className="whitespace-pre-line text-ink">{job.condition_notes}</p>
                  </div>
                )}
              </CardBody>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader
                title="Repair & bill"
                description={items.length ? `${items.length} part${items.length === 1 ? "" : "s"} used` : "No parts used yet"}
                icon={<Wrench className="h-4.5 w-4.5" />}
                action={
                  editable ? (
                    <ButtonLink href={`/service/jobs/edit?id=${job.id}`} size="sm" variant="subtle" icon={<Pencil className="h-3.5 w-3.5" />}>
                      Add work & parts
                    </ButtonLink>
                  ) : undefined
                }
              />
              {job.work_done && (
                <CardBody className="pt-0 text-sm">
                  <p className="mb-1 text-muted">Work done</p>
                  <p className="whitespace-pre-line text-ink">{job.work_done}</p>
                </CardBody>
              )}
              <div className="overflow-x-auto">
                <table className="w-full min-w-140 table-stack text-sm">
                  <thead>
                    <tr className="border-y border-line bg-surface-2/70 text-[11px] font-semibold tracking-wider text-muted uppercase">
                      <th className="px-5 py-2.5 text-left">Item</th>
                      <th className="px-3 py-2.5 text-right">Qty</th>
                      <th className="px-3 py-2.5 text-right">Price</th>
                      {job.completed_at && <th className="px-3 py-2.5 text-right">Unit cost</th>}
                      <th className="px-5 py-2.5 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id} className="border-b border-line">
                        <td className="px-5 py-3">
                          <p className="font-medium text-ink">{item.product?.name}</p>
                          <p className="font-mono text-[11px] text-muted">{item.product?.sku}</p>
                        </td>
                        <td className="tabular px-3 py-3 text-right">{qty(item.quantity, item.product?.unit?.short_name)}</td>
                        <td className="tabular px-3 py-3 text-right text-ink-2">{money(item.unit_price)}</td>
                        {job.completed_at && <td className="tabular px-3 py-3 text-right text-ink-2">{money(item.unit_cost)}</td>}
                        <td className="tabular px-5 py-3 text-right font-semibold">{money(item.line_total)}</td>
                      </tr>
                    ))}
                    <tr className="border-b border-line last:border-0">
                      <td className="px-5 py-3 font-medium text-ink">Service charge</td>
                      <td />
                      <td />
                      {job.completed_at && <td />}
                      <td className="tabular px-5 py-3 text-right font-semibold">{money(job.service_charge)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end border-t border-line bg-surface-2/50 px-5 py-4">
                <div className="w-full max-w-xs">
                  <TotalsList
                    rows={[
                      { label: "Parts", value: money(job.parts_total) },
                      { label: "Service charge", value: money(job.service_charge) },
                      { label: "Discount", value: job.discount > 0 ? `−${money(job.discount)}` : money(0), muted: job.discount === 0 },
                      { label: "Total", value: money(job.total), strong: true },
                    ]}
                  />
                </div>
              </div>
            </Card>

            {job.notes && (
              <Card>
                <CardHeader title="Internal notes" />
                <CardBody className="text-sm whitespace-pre-line text-ink-2">{job.notes}</CardBody>
              </Card>
            )}
          </div>

          <div className="space-y-6">
            <InfoCard title="Customer" icon={<UserRound className="h-4.5 w-4.5" />}>
              <p className="pb-1 text-base font-semibold text-ink">{job.customer_name}</p>
              <InfoLine label="Mobile">
                <a href={`tel:${job.customer_phone}`} className="text-brand hover:underline">
                  {job.customer_phone}
                </a>
              </InfoLine>
            </InfoCard>

            <InfoCard title="Payment" icon={<CircleDollarSign className="h-4.5 w-4.5" />}>
              <InfoLine label="Estimated cost">{job.estimated_cost !== null ? money(job.estimated_cost) : null}</InfoLine>
              <InfoLine label="Bill total">{money(job.total)}</InfoLine>
              <InfoLine label="Advance paid">{money(job.advance_paid)}</InfoLine>
              {job.status === "delivered" && (
                <InfoLine label="Paid on delivery">
                  {money(job.paid_on_delivery)}
                  {deliveryPayments.length ? (
                    <span className="block text-xs font-normal text-muted">
                      {deliveryPayments.map((payment) => [paymentMethodLabel(payment.method), payment.reference].filter(Boolean).join(" · ")).join(", ")}
                    </span>
                  ) : null}
                </InfoLine>
              )}
              {(job.paid_later ?? 0) > 0 && <InfoLine label="Collected later">{money(job.paid_later)}</InfoLine>}
              <InfoLine label="Balance due">
                <span className={job.balance_due > 0 ? "text-amber-600 dark:text-amber-400" : undefined}>{money(job.balance_due)}</span>
              </InfoLine>
              {job.completed_at && (
                <InfoLine label="Profit (after parts cost)">
                  <span className={profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"}>{money(profit)}</span>
                </InfoLine>
              )}
            </InfoCard>

            <InfoCard title="Job" icon={<Building2 className="h-4.5 w-4.5" />}>
              <InfoLine label="Branch">{job.branch?.name}</InfoLine>
              <InfoLine label="Received">{date(job.received_date)}</InfoLine>
              <InfoLine label="Est. delivery">{job.estimated_delivery_date ? date(job.estimated_delivery_date) : null}</InfoLine>
              <InfoLine label="Warranty">{job.warranty_days ? `${job.warranty_days} days` : null}</InfoLine>
              <InfoLine label="Received by">{job.creator?.name}</InfoLine>
            </InfoCard>

            <Card>
              <CardHeader title="Activity" />
              <CardBody>
                <Timeline events={timeline(job)} />
              </CardBody>
            </Card>
          </div>
        </div>
      </div>

      {(printing === "receiving" || printing === "delivery") && (
        <div className="hidden print:block">
          <JobReceipt job={job} copy={printing} />
        </div>
      )}
      {printing === "tag" && (
        <LabelPrintArea active={printActive}>
          <DeviceTag job={job} />
        </LabelPrintArea>
      )}

      <DeliverDialog
        key={deliverOpen ? `deliver-${job.id}` : "closed"}
        job={job}
        open={deliverOpen}
        onClose={closeDeliver}
        loading={deliver.isPending}
        error={deliver.error?.message}
        onConfirm={(body) => deliver.mutate(body)}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onClose={() => setConfirm(null)}
        onConfirm={() => remove.mutate(undefined)}
        loading={remove.isPending}
        title="Delete this job?"
        message={`${job.number} will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete job"
      />
      <ConfirmDialog
        open={confirm === "cancel"}
        onClose={() => setConfirm(null)}
        onConfirm={() => action.mutate("cancel")}
        loading={action.isPending}
        title="Cancel this job?"
        message={`Use this when the customer takes the device back without a repair. No parts will be taken from stock.${job.advance_paid > 0 ? ` Refund the advance of ${money(job.advance_paid)}.` : ""}`}
        confirmLabel="Cancel job"
      />
      <ConfirmDialog
        open={confirm === "start"}
        tone="primary"
        onClose={() => setConfirm(null)}
        onConfirm={() => action.mutate("start")}
        loading={action.isPending}
        title="Start the repair?"
        message="The job moves to In repair. You can still add parts and charges."
        confirmLabel="Start repair"
      />
      <ConfirmDialog
        open={confirm === "complete"}
        tone="primary"
        onClose={() => setConfirm(null)}
        onConfirm={() => action.mutate("complete")}
        loading={action.isPending}
        title="Mark as ready for pickup?"
        message={
          items.length > 0 ? (
            <>
              {items.length} part{items.length === 1 ? "" : "s"} will be deducted from <strong>{job.branch?.name}</strong> stock, and the bill of{" "}
              <strong>{money(job.total)}</strong> is locked.
            </>
          ) : job.parts_total + job.service_charge <= 0 && (job.estimated_cost ?? 0) > 0 ? (
            <>
              Nothing is billed yet, so the estimated cost of <strong>{money(job.estimated_cost)}</strong> will be charged as the service charge and locked —
              use <em>Update job</em> first if the final price is different.
            </>
          ) : (
            <>
              No parts are recorded. The bill of <strong>{money(job.total)}</strong> will be locked — use <em>Update job</em> first if you need to add parts or
              a service charge.
            </>
          )
        }
        confirmLabel="Mark ready"
      />
      {productScan.modal}
    </>
  );
}

function DeliverDialog({
  job,
  open,
  onClose,
  onConfirm,
  loading,
  error,
}: {
  job: ServiceJob;
  open: boolean;
  onClose: () => void;
  onConfirm: (body: DeliverBody) => void;
  loading: boolean;
  error?: string;
}) {
  const [discount, setDiscount] = useState(String(job.discount || ""));
  const subtotal = job.parts_total + job.service_charge;
  const total = subtotal - Math.min(n(discount), subtotal);
  const owed = Math.max(0, total - job.advance_paid);
  const [payment, setPayment] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [reference, setReference] = useState("");
  const paying = payment ?? String(owed);
  const remaining = owed - n(paying);
  const methodHint = PAYMENT_METHODS.find((option) => option.value === method)?.hint;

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
          <Button
            variant="success"
            loading={loading}
            icon={<ReceiptText className="h-4 w-4" />}
            onClick={() => onConfirm({ payment: n(paying), discount: n(discount), method, reference: reference.trim() || null })}
          >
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
            { label: "To collect", value: money(owed), strong: true },
          ]}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Discount">
            {(id) => <Input id={id} type="number" min={0} step="any" value={discount} onChange={(e) => setDiscount(e.target.value)} />}
          </Field>
          <Field label="Amount received" hint={remaining > 0.005 ? `${money(remaining)} left unpaid` : "Paid in full"}>
            {(id) => <Input id={id} type="number" min={0} step="any" value={paying} onChange={(e) => setPayment(e.target.value)} />}
          </Field>
        </div>
        {n(paying) > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Paid by">
              {(id) => (
                <Select id={id} value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
                  {PAYMENT_METHODS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            {method !== "cash" && (
              <Field label="Reference" hint={methodHint}>
                {(id) => <Input id={id} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} />}
              </Field>
            )}
          </div>
        )}
        <ErrorBanner message={error} />
      </div>
    </Modal>
  );
}

function timeline(job: ServiceJob): TimelineEvent[] {
  const events: TimelineEvent[] = [
    {
      key: "received",
      title: "Device received",
      time: dateTime(job.created_at),
      description:
        [job.creator ? `by ${job.creator.name}` : null, job.advance_paid > 0 ? `advance ${money(job.advance_paid)}` : null].filter(Boolean).join(" · ") ||
        undefined,
      tone: "slate",
    },
  ];
  if (job.started_at) events.push({ key: "started", title: "Repair started", time: dateTime(job.started_at), tone: "brand" });
  if (job.completed_at)
    events.push({
      key: "ready",
      title: "Ready for pickup",
      time: dateTime(job.completed_at),
      tone: "amber",
      description: `Parts cost ${money(job.cost_total)}`,
    });
  if (job.delivered_at)
    events.push({
      key: "delivered",
      title: "Delivered to customer",
      time: dateTime(job.delivered_at),
      tone: "green",
      description: `Collected ${money(job.paid_on_delivery)}`,
    });
  if (job.cancelled_at) events.push({ key: "cancelled", title: "Cancelled", time: dateTime(job.cancelled_at), tone: "red" });
  return events;
}
