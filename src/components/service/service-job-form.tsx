"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { History, Info, PackagePlus, Printer, Save, Smartphone, Tag, Trash2, UserRound, Wrench } from "lucide-react";
import { http } from "@/lib/api";
import { date, money, qty, today } from "@/lib/format";
import { useApiMutation, useDebounced, useScopedQuery } from "@/lib/hooks";
import { usePrinterSettings } from "@/lib/printer";
import { printsDirect } from "@/lib/serial-printer";
import type { Paginated, PaymentMethod, ServiceJob } from "@/lib/types";
import { ACCESSORIES, cn, priceWithTax } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Checkbox, Field, FormGrid, Input, Select, Textarea } from "@/components/ui/form";
import { EmptyState } from "@/components/ui/misc";
import { ProductPicker, type LookupProduct } from "@/components/inventory/product-picker";
import { CellInput, ErrorBanner, TotalsList, n } from "@/components/documents/parts";
import { MethodFields } from "@/components/service/job-dialogs";
import { ACCOUNTS_KEY } from "@/components/accounts/shared";

interface PartLine {
  key: string;
  product_id: number;
  name: string;
  sku: string;
  unit: string | null;
  on_hand: number | null;
  allow_negative: boolean;
  quantity: string;
  /** What the customer pays for one, tax included. */
  unit_price: string;
  tax_rate: number;
}

function partsFrom(job: ServiceJob | undefined): PartLine[] {
  return (job?.items ?? []).map((item) => ({
    key: `item-${item.id}`,
    product_id: item.product_id,
    name: item.product?.name ?? `Product #${item.product_id}`,
    sku: item.product?.sku ?? "",
    unit: item.product?.unit?.short_name ?? null,
    on_hand: null,
    allow_negative: false,
    quantity: String(item.quantity),
    unit_price: String(item.unit_price),
    tax_rate: item.tax_rate,
  }));
}

const str = (value: number | string | null | undefined) => (value === null || value === undefined ? "" : String(value));

const PRINT_CHOICES_KEY = "clutch.job-print";

/** What to print after booking a device in, as last ticked on this computer. */
function readPrintChoices(): { receiving?: boolean; tag?: boolean } {
  try {
    return JSON.parse(localStorage.getItem(PRINT_CHOICES_KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}

/**
 * Book a device in (mirrors the paper "receiving copy"), or update a job on the bench
 * with the work done, parts used and charges.
 */
export function ServiceJobForm({ job }: { job?: ServiceJob }) {
  const router = useRouter();
  const { company, branch } = useSession();
  const editing = job !== undefined;

  const [form, setForm] = useState({
    branch_id: String(job?.branch_id ?? branch?.id ?? company.branches[0]?.id ?? ""),
    received_date: job?.received_date ?? today(),
    customer_name: job?.customer_name ?? "",
    customer_phone: job?.customer_phone ?? "",
    device_brand: job?.device_brand ?? "",
    device_model: job?.device_model ?? "",
    imei_1: job?.imei_1 ?? "",
    imei_2: job?.imei_2 ?? "",
    accessories_note: job?.accessories_note ?? "",
    problem: job?.problem ?? "",
    condition_notes: job?.condition_notes ?? "",
    estimated_delivery_date: job?.estimated_delivery_date ?? "",
    estimated_cost: str(job?.estimated_cost),
    advance_paid: str(job?.advance_paid || ""),
    work_done: job?.work_done ?? "",
    service_charge: job?.free_repair ? "0" : str(job?.service_charge || ""),
    discount: str(job?.discount || ""),
    warranty_days: str(job?.warranty_days),
    notes: job?.notes ?? "",
  });
  const [accessories, setAccessories] = useState<string[]>(job?.accessories ?? ["phone"]);
  const [advanceMethod, setAdvanceMethod] = useState<PaymentMethod>(job?.advance_method ?? "cash");
  const [advanceReference, setAdvanceReference] = useState(job?.advance_reference ?? "");
  const [parts, setParts] = useState<PartLine[]>(() => partsFrom(job));
  const [printChoices, setPrintChoices] = useState(() => (editing ? {} : readPrintChoices()));
  // The receiving copy is an A4 page. A counter with a sticker printer often has no other, so there it waits to be ticked.
  const stickersDirect = printsDirect(usePrinterSettings());
  const printAfterSave = printChoices.receiving ?? (!editing && !stickersDirect);
  const tagAfterSave = printChoices.tag ?? !editing;
  const choosePrint = (patch: { receiving?: boolean; tag?: boolean }) => {
    const next = { ...printChoices, ...patch };
    setPrintChoices(next);
    if (!editing) localStorage.setItem(PRINT_CHOICES_KEY, JSON.stringify(next));
  };

  const set = (field: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [field]: event.target.value }));

  // Recognise returning customers by phone number.
  const phone = useDebounced(form.customer_phone.trim(), 400);
  const history = useScopedQuery(
    ["service-jobs", "by-phone", phone],
    () => http.get<Paginated<ServiceJob>>("service-jobs", { search: phone, per_page: 5 }),
    { enabled: !editing && phone.length >= 6, staleTime: 30_000 },
  );
  const previousJobs = (history.data?.data ?? []).filter((previous) => previous.customer_phone === phone);

  const save = useApiMutation(
    (body: Record<string, unknown>) => (job ? http.put<ServiceJob>(`service-jobs/${job.id}`, body) : http.post<ServiceJob>("service-jobs", body)),
    {
      invalidate: [["service-jobs"], ["customers"], ["dashboard"], ACCOUNTS_KEY],
      success: (result) => (job ? `${result.number} updated` : `${result.number} received`),
      onSuccess: (result) => {
        // The sticker first: straight to the printer it needs no dialog, so it is not held up by the receiving copy's.
        const layouts = [tagAfterSave && "tag", printAfterSave && "receiving"].filter(Boolean);
        router.push(`/service/jobs/view?id=${result.id}${layouts.length ? `&print=${layouts.join(",")}` : ""}`);
      },
    },
  );
  const err = (field: string) => save.error?.field(field);

  const addPart = (product: LookupProduct) => {
    setParts((current) => {
      const existing = current.find((line) => line.product_id === product.id);
      if (existing) return current.map((line) => (line === existing ? { ...line, quantity: String(n(line.quantity) + 1) } : line));
      return [
        ...current,
        {
          key: `new-${product.id}-${Date.now()}`,
          product_id: product.id,
          name: product.name,
          sku: product.sku,
          unit: product.unit?.short_name ?? null,
          on_hand: product.on_hand,
          allow_negative: product.allow_negative_stock,
          quantity: "1",
          unit_price: String(priceWithTax(product)),
          tax_rate: product.tax_rate,
        },
      ];
    });
  };
  const updatePart = (key: string, patch: Partial<PartLine>) => setParts((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));

  const partsTotal = parts.reduce((sum, line) => sum + n(line.quantity) * n(line.unit_price), 0);
  const subtotal = partsTotal + n(form.service_charge);
  const discount = Math.min(n(form.discount), subtotal);
  const total = subtotal - discount;
  // A typed 0 means free of charge; left empty, the bill is still to be decided.
  const freeRepair = editing && form.service_charge.trim() !== "" && subtotal <= 0;
  const balance = (editing ? total : n(form.estimated_cost)) - n(form.advance_paid);

  const toggleAccessory = (value: string) =>
    setAccessories((current) => (current.includes(value) ? current.filter((a) => a !== value) : [...current, value]));

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const nullable = (value: string) => (value.trim() === "" ? null : value.trim());
    save.mutate({
      branch_id: form.branch_id ? Number(form.branch_id) : null,
      received_date: form.received_date,
      customer_name: form.customer_name,
      customer_phone: form.customer_phone,
      device_brand: form.device_brand,
      device_model: nullable(form.device_model),
      imei_1: nullable(form.imei_1),
      imei_2: nullable(form.imei_2),
      accessories,
      accessories_note: accessories.includes("other") ? nullable(form.accessories_note) : null,
      problem: form.problem,
      condition_notes: nullable(form.condition_notes),
      estimated_delivery_date: nullable(form.estimated_delivery_date),
      estimated_cost: nullable(form.estimated_cost) === null ? null : n(form.estimated_cost),
      advance_paid: n(form.advance_paid),
      advance_method: advanceMethod,
      advance_reference: advanceMethod === "cash" ? null : nullable(advanceReference),
      work_done: nullable(form.work_done),
      service_charge: n(form.service_charge),
      free_repair: freeRepair,
      discount: n(form.discount),
      warranty_days: nullable(form.warranty_days) === null ? null : n(form.warranty_days),
      notes: nullable(form.notes),
      items: parts.map((line) => ({ product_id: line.product_id, quantity: n(line.quantity), unit_price: n(line.unit_price), tax_rate: line.tax_rate })),
    });
  };

  const generalError = save.error && (save.error.field("items") ?? save.error.field("status") ?? (Object.keys(save.error.errors).length === 0 ? save.error.message : null));

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-6 xl:grid-cols-3">
      <div className="space-y-6 xl:col-span-2">
        <Card>
          <CardHeader title="Customer" description="Who is leaving the device with you." icon={<UserRound className="h-[18px] w-[18px]" />} />
          <CardBody>
            <FormGrid>
              <Field label="Mobile no." required error={err("customer_phone")}>
                {(id) => <Input id={id} type="tel" value={form.customer_phone} onChange={set("customer_phone")} invalid={!!err("customer_phone")} placeholder="e.g. 01711 000000" autoFocus={!editing} />}
              </Field>
              <Field label="Customer name" required error={err("customer_name")}>
                {(id) => <Input id={id} value={form.customer_name} onChange={set("customer_name")} invalid={!!err("customer_name")} />}
              </Field>
            </FormGrid>
            {previousJobs.length > 0 && (
              <div className="mt-4 rounded-xl border border-brand/20 bg-brand/[0.05] px-4 py-3 text-sm">
                <p className="flex items-center gap-2 font-semibold text-ink">
                  <History className="h-4 w-4 text-brand" /> Returning customer — {previousJobs.length} earlier job{previousJobs.length === 1 ? "" : "s"}
                </p>
                <ul className="mt-1.5 space-y-0.5 text-xs text-ink-2">
                  {previousJobs.map((previous) => (
                    <li key={previous.id}>
                      <span className="font-mono">{previous.number}</span> · {date(previous.received_date)} · {previous.device_brand} {previous.device_model} — {previous.problem.slice(0, 60)}
                    </li>
                  ))}
                </ul>
                {form.customer_name === "" && (
                  <Button size="xs" variant="subtle" className="mt-2" onClick={() => setForm((current) => ({ ...current, customer_name: previousJobs[0].customer_name }))}>
                    Use name “{previousJobs[0].customer_name}”
                  </Button>
                )}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Device" description="Brand, model and IMEI as written on the receiving copy." icon={<Smartphone className="h-[18px] w-[18px]" />} />
          <CardBody className="space-y-5">
            <FormGrid>
              <Field label="Phone brand" required error={err("device_brand")}>
                {(id) => <Input id={id} value={form.device_brand} onChange={set("device_brand")} invalid={!!err("device_brand")} placeholder="e.g. Samsung" list="service-brands" />}
              </Field>
              <Field label="Model" error={err("device_model")}>
                {(id) => <Input id={id} value={form.device_model} onChange={set("device_model")} placeholder="e.g. Galaxy A54" />}
              </Field>
              <Field label="IMEI no. 1" hint="Dial *#06# on the phone" error={err("imei_1")}>
                {(id) => <Input id={id} inputMode="numeric" value={form.imei_1} onChange={set("imei_1")} className="font-mono" invalid={!!err("imei_1")} />}
              </Field>
              <Field label="IMEI no. 2" error={err("imei_2")}>
                {(id) => <Input id={id} inputMode="numeric" value={form.imei_2} onChange={set("imei_2")} className="font-mono" invalid={!!err("imei_2")} />}
              </Field>
            </FormGrid>
            <datalist id="service-brands">
              {["Samsung", "Apple iPhone", "Xiaomi", "Redmi", "Realme", "Oppo", "Vivo", "OnePlus", "Infinix", "Tecno", "Huawei", "Honor", "Nokia", "Symphony", "Walton", "Motorola", "Google Pixel"].map((brand) => (
                <option key={brand} value={brand} />
              ))}
            </datalist>

            <div>
              <p className="mb-2 text-[13px] font-medium text-ink-2">Accessories received</p>
              <div className="flex flex-wrap gap-2">
                {ACCESSORIES.map((accessory) => {
                  const checked = accessories.includes(accessory.value);
                  return (
                    <label
                      key={accessory.value}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition",
                        checked ? "border-brand/40 bg-brand/[0.06] font-medium text-ink" : "border-line text-ink-2 hover:border-line-strong",
                      )}
                    >
                      <Checkbox checked={checked} onChange={() => toggleAccessory(accessory.value)} />
                      {accessory.label}
                    </label>
                  );
                })}
              </div>
              {accessories.includes("other") && (
                <Input className="mt-3" value={form.accessories_note} onChange={set("accessories_note")} placeholder="What else was handed over? e.g. back cover, earphones" />
              )}
            </div>

            <Field label="Problem / customer complaint" required error={err("problem")}>
              {(id) => <Textarea id={id} rows={3} value={form.problem} onChange={set("problem")} invalid={!!err("problem")} placeholder="e.g. Screen cracked, touch not working, not charging" />}
            </Field>
            <Field label="Physical condition / remarks" hint="Scratches, dents, missing screws — protects you at pickup" error={err("condition_notes")}>
              {(id) => <Textarea id={id} rows={2} value={form.condition_notes} onChange={set("condition_notes")} placeholder="e.g. Back panel scratched, power button loose" />}
            </Field>
          </CardBody>
        </Card>

        {editing && (
          <Card>
            <CardHeader
              title="Repair work & parts"
              description="Parts come out of stock at the branch when the job is marked ready."
              icon={<Wrench className="h-[18px] w-[18px]" />}
            />
            <CardBody className="space-y-4">
              <Field label="Work done / diagnosis" error={err("work_done")}>
                {(id) => <Textarea id={id} rows={2} value={form.work_done} onChange={set("work_done")} placeholder="e.g. Replaced display assembly and cleaned charging port" />}
              </Field>
              <ProductPicker onSelect={addPart} branchId={form.branch_id ? Number(form.branch_id) : null} priceField="with_tax" placeholder="Add a part from inventory — search by name, SKU or barcode…" />
              {parts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line">
                  <EmptyState icon={<PackagePlus className="h-6 w-6" />} title="No parts used" description="Labour-only repairs need no parts. Add any spare parts you fit." />
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[560px] table-stack text-sm">
                    <thead>
                      <tr className="border-b border-line bg-surface-2/70 text-[11px] font-semibold tracking-wider text-muted uppercase">
                        <th className="px-4 py-2.5 text-left">Part</th>
                        <th className="w-28 px-2 py-2.5 text-right">Qty</th>
                        <th className="w-32 px-2 py-2.5 text-right">{parts.some((line) => line.tax_rate > 0) ? "Price incl. tax" : "Price"}</th>
                        <th className="w-28 px-4 py-2.5 text-right">Total</th>
                        <th className="w-12" />
                      </tr>
                    </thead>
                    <tbody>
                      {parts.map((line, index) => {
                        const short = line.on_hand !== null && !line.allow_negative && n(line.quantity) > line.on_hand;
                        const lineError = err(`items.${index}.product_id`) ?? err(`items.${index}.quantity`) ?? err(`items.${index}.unit_price`);
                        return (
                          <tr key={line.key} className="border-b border-line align-top last:border-0">
                            <td className="px-4 py-3">
                              <p className="font-medium text-ink">{line.name}</p>
                              <p className="font-mono text-[11px] text-muted">
                                {line.sku}
                                {line.on_hand !== null && (
                                  <span className={short ? "ml-2 font-sans font-semibold text-amber-600 dark:text-amber-400" : "ml-2 font-sans"}>· {qty(line.on_hand, line.unit)} in stock</span>
                                )}
                              </p>
                              {lineError && <p className="mt-1 text-xs font-medium text-red-500">{lineError}</p>}
                            </td>
                            <td className="px-2 py-2.5">
                              <CellInput ariaLabel={`Quantity for ${line.name}`} value={line.quantity} onChange={(value) => updatePart(line.key, { quantity: value })} suffix={line.unit ?? undefined} invalid={short} />
                            </td>
                            <td className="px-2 py-2.5">
                              <CellInput ariaLabel={`Price for ${line.name}`} value={line.unit_price} onChange={(value) => updatePart(line.key, { unit_price: value })} />
                            </td>
                            <td className="tabular px-4 py-3 text-right font-semibold text-ink">{money(n(line.quantity) * n(line.unit_price))}</td>
                            <td data-cell="actions" className="py-2.5 pr-2">
                              <button
                                type="button"
                                onClick={() => setParts((current) => current.filter((l) => l.key !== line.key))}
                                className="rounded-lg p-2 text-muted transition hover:bg-red-500/10 hover:text-red-600"
                                aria-label={`Remove ${line.name}`}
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
              <FormGrid className="sm:grid-cols-3">
                <Field label="Service charge" hint={freeRepair ? "Free repair: the customer pays nothing" : "Labour. Enter 0 for a free repair"} error={err("service_charge")}>
                  {(id) => <Input id={id} type="number" min={0} step="any" value={form.service_charge} onChange={set("service_charge")} invalid={!!err("service_charge")} />}
                </Field>
                <Field label="Discount" error={err("discount")}>
                  {(id) => <Input id={id} type="number" min={0} step="any" value={form.discount} onChange={set("discount")} />}
                </Field>
                <Field label="Warranty" error={err("warranty_days")}>
                  {(id) => <Input id={id} type="number" min={0} step={1} value={form.warranty_days} onChange={set("warranty_days")} trailing="days" />}
                </Field>
              </FormGrid>
            </CardBody>
          </Card>
        )}

        <Card>
          <CardHeader title="Internal notes" description="For your team only — not printed." />
          <CardBody>
            <Textarea value={form.notes} onChange={set("notes")} rows={2} placeholder="e.g. Customer prefers a call before replacing parts." />
          </CardBody>
        </Card>
      </div>

      <div>
        <div className="space-y-4 xl:sticky xl:top-24">
          <Card>
            <CardHeader title="Job details" />
            <CardBody className="space-y-4">
              <Field label="Received at branch" required error={err("branch_id")}>
                {(id) => (
                  <Select id={id} value={form.branch_id} onChange={set("branch_id")} invalid={!!err("branch_id")}>
                    {company.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Date received" required error={err("received_date")}>
                {(id) => <Input id={id} type="date" value={form.received_date} onChange={set("received_date")} invalid={!!err("received_date")} />}
              </Field>
              <Field label="Estimated delivery date" error={err("estimated_delivery_date")}>
                {(id) => <Input id={id} type="date" value={form.estimated_delivery_date} onChange={set("estimated_delivery_date")} invalid={!!err("estimated_delivery_date")} />}
              </Field>
              <FormGrid>
                <Field label="Estimated cost" error={err("estimated_cost")}>
                  {(id) => <Input id={id} type="number" min={0} step="any" value={form.estimated_cost} onChange={set("estimated_cost")} invalid={!!err("estimated_cost")} />}
                </Field>
                <Field label="Advance paid" error={err("advance_paid")}>
                  {(id) => <Input id={id} type="number" min={0} step="any" value={form.advance_paid} onChange={set("advance_paid")} invalid={!!err("advance_paid")} />}
                </Field>
              </FormGrid>
              {n(form.advance_paid) > 0 && (
                <MethodFields label="Advance paid by" method={advanceMethod} onMethod={setAdvanceMethod} reference={advanceReference} onReference={setAdvanceReference} />
              )}
            </CardBody>
          </Card>

          <Card className="overflow-hidden">
            <div className="border-b border-line bg-surface-2 px-5 py-4">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">{editing ? "Bill" : "Estimate"}</p>
              <p className="tabular mt-1 text-3xl font-bold tracking-tight">{money(editing ? total : n(form.estimated_cost))}</p>
            </div>
            <CardBody className="pt-4">
              <TotalsList
                rows={[
                  ...(editing
                    ? [
                        { label: "Parts", value: money(partsTotal) },
                        { label: "Service charge", value: money(n(form.service_charge)) },
                        { label: "Discount", value: discount > 0 ? `−${money(discount)}` : money(0), muted: discount === 0 },
                      ]
                    : []),
                  { label: "Advance paid", value: n(form.advance_paid) > 0 ? `−${money(n(form.advance_paid))}` : money(0), muted: n(form.advance_paid) === 0 },
                  balance < 0 && (editing || form.estimated_cost.trim() !== "")
                    ? { label: "Advance above the bill", value: money(-balance), strong: true }
                    : { label: "Balance due", value: money(Math.max(0, balance)), strong: true },
                ]}
              />
              <div className="mt-5 space-y-3">
                <ErrorBanner message={generalError} />
                <label className="flex items-center gap-2 text-sm text-ink-2">
                  <Checkbox checked={printAfterSave} onChange={(e) => choosePrint({ receiving: e.target.checked })} />
                  <Printer className="h-4 w-4 text-muted" /> Print receiving copy after saving (A4 printer)
                </label>
                <label className="flex items-center gap-2 text-sm text-ink-2">
                  <Checkbox checked={tagAfterSave} onChange={(e) => choosePrint({ tag: e.target.checked })} />
                  <Tag className="h-4 w-4 text-muted" /> Print barcode sticker after saving
                </label>
                <Button type="submit" className="w-full" size="lg" loading={save.isPending} icon={<Save className="h-4 w-4" />}>
                  {editing ? "Save changes" : "Receive device"}
                </Button>
                <Button variant="secondary" className="w-full" onClick={() => router.back()}>
                  Cancel
                </Button>
              </div>
              {!editing && (
                <p className="mt-4 flex items-start gap-2 text-xs text-muted">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Add the parts used and the service charge once you start the repair.
                </p>
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </form>
  );
}
