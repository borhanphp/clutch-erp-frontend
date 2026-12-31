import type { ReactNode } from "react";
import { addDays, parseISO } from "date-fns";
import { date, dateTime, money, qty } from "@/lib/format";
import type { ServiceJob } from "@/lib/types";
import { ACCESSORIES, cn, paymentMethodLabel } from "@/lib/utils";
import { Barcode } from "@/components/ui/barcode";

export type ReceiptCopy = "receiving" | "delivery";

/**
 * Print layout for a service job. Uses fixed light colours so it prints the same in dark mode.
 * "receiving" mirrors the paper intake slip; "delivery" is the bill handed over with the device.
 */
export function JobReceipt({ job, copy }: { job: ServiceJob; copy: ReceiptCopy }) {
  const shop = job.company;
  const branch = job.branch;
  const address = [branch?.address, branch?.city].filter(Boolean).join(", ") || shop?.address;
  const phones = [branch?.phone, shop?.phone].filter((value, index, all) => value && all.indexOf(value) === index).join(", ");
  const device = [job.device_brand, job.device_model].filter(Boolean).join(" / ");
  const warrantyUntil = job.warranty_days && job.delivered_at ? date(addDays(parseISO(job.delivered_at), job.warranty_days)) : null;

  return (
    <div className="mx-auto max-w-[780px] bg-white p-2 text-[13px] text-stone-900 [print-color-adjust:exact] [-webkit-print-color-adjust:exact]">
      <header className="flex items-start justify-between gap-6 border-b-2 border-indigo-800 pb-3">
        <div className="flex items-center gap-3">
          {shop?.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shop.logo_url} alt="" className="h-14 w-14 shrink-0 object-contain" />
          )}
          <div>
            <p className="text-2xl font-extrabold tracking-tight text-indigo-900">{shop?.name ?? branch?.name}</p>
            {shop?.legal_name && shop.legal_name !== shop.name && <p className="text-xs text-stone-600">{shop.legal_name}</p>}
            <p className="mt-0.5 text-xs font-semibold tracking-[0.18em] text-indigo-700 uppercase">Mobile servicing</p>
          </div>
        </div>
        <div className="text-right text-xs leading-5 text-stone-700">
          {branch?.name && <p className="font-semibold text-stone-900">{branch.name}</p>}
          {address && <p>{address}</p>}
          {phones && <p>Phone: {phones}</p>}
          {(branch?.email || shop?.email) && <p>{branch?.email || shop?.email}</p>}
        </div>
      </header>

      <div className="my-3 flex items-center gap-4">
        <h1 className="flex-1 rounded-md bg-indigo-800 py-1.5 text-center text-base font-bold tracking-[0.12em] text-white uppercase">
          {copy === "receiving" ? "Mobile servicing receiving copy" : "Service delivery receipt"}
        </h1>
        {/* Scanned at pickup to open the job and deliver it. */}
        <Barcode value={job.number} height="10mm" className="w-52 shrink-0" />
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
        <Row label="Job receipt no.">
          <span className="font-mono font-bold">{job.number}</span>
        </Row>
        <Row label={copy === "receiving" ? "Date" : "Delivered"}>{copy === "receiving" ? date(job.received_date) : dateTime(job.delivered_at ?? job.completed_at)}</Row>
        <Row label="Customer name" wide>
          {job.customer_name}
        </Row>
        <Row label="Mobile no." wide>
          {job.customer_phone}
        </Row>
        <Row label="Phone brand / model" wide>
          {device}
        </Row>
        <Row label="IMEI no. 1">
          <span className="font-mono">{job.imei_1}</span>
        </Row>
        <Row label="IMEI no. 2">
          <span className="font-mono">{job.imei_2}</span>
        </Row>
        <Row label="Accessories received" wide>
          <span className="flex flex-wrap gap-x-5 gap-y-1">
            {ACCESSORIES.map((accessory) => {
              const checked = job.accessories?.includes(accessory.value as never);
              return (
                <span key={accessory.value} className="inline-flex items-center gap-1.5">
                  <span className={cn("inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm border border-stone-500 text-[10px] leading-none font-bold", checked && "border-indigo-800 bg-indigo-800 text-white")}>
                    {checked ? "✓" : ""}
                  </span>
                  {accessory.value === "other" && checked && job.accessories_note ? `Other: ${job.accessories_note}` : accessory.label}
                </span>
              );
            })}
          </span>
        </Row>
        <Row label="Problem / customer complaint" wide tall>
          <span className="whitespace-pre-line">{job.problem}</span>
        </Row>
        {copy === "receiving" ? (
          <>
            <Row label="Physical condition / remarks" wide tall>
              <span className="whitespace-pre-line">{job.condition_notes}</span>
            </Row>
            <Row label="Estimated delivery date">{date(job.estimated_delivery_date)}</Row>
            <Row label="Estimated cost">{job.estimated_cost !== null ? money(job.estimated_cost) : ""}</Row>
            {job.advance_paid > 0 && (
              <Row label="Advance paid">
                <span className="font-semibold">
                  {money(job.advance_paid)} ({[paymentMethodLabel(job.advance_method), job.advance_reference].filter(Boolean).join(" · ")})
                </span>
              </Row>
            )}
          </>
        ) : (
          job.work_done && (
            <Row label="Work done" wide tall>
              <span className="whitespace-pre-line">{job.work_done}</span>
            </Row>
          )
        )}
      </div>

      {copy === "delivery" && <Bill job={job} warrantyUntil={warrantyUntil} />}

      {copy === "receiving" && (
        <p className="mt-3 text-[11px] leading-4 text-stone-600">
          Please bring this copy when collecting your device. We are not responsible for data loss or for devices not collected within 30 days of the
          delivery date.
        </p>
      )}

      <footer className="mt-12 grid grid-cols-2 gap-16 text-center text-xs font-semibold text-indigo-900">
        <div className="border-t border-indigo-900 pt-1.5">Customer signature</div>
        <div className="border-t border-indigo-900 pt-1.5">
          {copy === "receiving" ? "Received by" : "Delivered by"} / signature
          {copy === "receiving" && job.creator && <span className="block font-normal text-stone-600">{job.creator.name}</span>}
        </div>
      </footer>
    </div>
  );
}

function Row({ label, children, wide, tall }: { label: string; children: ReactNode; wide?: boolean; tall?: boolean }) {
  return (
    <div className={cn("flex overflow-hidden rounded-md border border-indigo-300", wide && "col-span-2", tall && "min-h-[52px]")}>
      <span className="flex w-44 shrink-0 items-center bg-indigo-800 px-2.5 py-1 text-xs font-semibold text-white">{label}:</span>
      <span className="flex flex-1 items-center px-2.5 py-1">{children}</span>
    </div>
  );
}

function Bill({ job, warrantyUntil }: { job: ServiceJob; warrantyUntil: string | null }) {
  const items = job.items ?? [];
  const subtotal = job.parts_total + job.service_charge;
  const deliveryPayments = job.payments?.filter((payment) => payment.kind === "sale") ?? [];

  return (
    <div className="mt-4">
      <table className="w-full border-collapse text-[13px]">
        <thead>
          <tr className="border-b-2 border-indigo-800 text-left text-xs text-indigo-900 uppercase">
            <th className="py-1.5">Description</th>
            <th className="py-1.5 text-right">Qty</th>
            <th className="py-1.5 text-right">Price</th>
            <th className="py-1.5 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id} className="border-b border-stone-200">
              <td className="py-1.5">{item.product?.name}</td>
              <td className="py-1.5 text-right tabular-nums">{qty(item.quantity, item.product?.unit?.short_name)}</td>
              <td className="py-1.5 text-right tabular-nums">{money(item.unit_price)}</td>
              <td className="py-1.5 text-right tabular-nums">{money(item.line_total)}</td>
            </tr>
          ))}
          <tr className="border-b border-stone-200">
            <td className="py-1.5">Service charge</td>
            <td />
            <td />
            <td className="py-1.5 text-right tabular-nums">{money(job.service_charge)}</td>
          </tr>
        </tbody>
      </table>

      <div className="mt-3 flex items-start justify-between gap-8">
        <div className="text-xs leading-5 text-stone-700">
          {job.warranty_days ? (
            <p>
              <span className="font-semibold text-stone-900">Warranty:</span> {job.warranty_days} days{warrantyUntil ? ` (until ${warrantyUntil})` : ""} on the parts
              replaced. Physical or liquid damage voids the warranty.
            </p>
          ) : (
            <p>No warranty on this repair.</p>
          )}
          <p>Received on {date(job.received_date)}.</p>
        </div>
        <dl className="w-64 shrink-0 space-y-1 tabular-nums">
          <BillLine label="Subtotal" value={money(subtotal)} />
          {job.discount > 0 && <BillLine label="Discount" value={`−${money(job.discount)}`} />}
          <BillLine label="Total" value={money(job.total)} strong />
          {job.tax_total > 0 && <BillLine label="Tax included" value={money(job.tax_total)} />}
          {job.advance_paid > 0 && <BillLine label="Advance paid" value={`−${money(job.advance_paid)}`} />}
          <BillLine label={deliveryPayments.length ? `Paid now (${deliveryPayments.map((payment) => paymentMethodLabel(payment.method)).join(" + ")})` : "Paid now"} value={`−${money(job.paid_on_delivery)}`} />
          {(job.paid_later ?? 0) > 0 && <BillLine label="Paid since" value={`−${money(job.paid_later)}`} />}
          {job.refunded > 0 && <BillLine label="Given back" value={money(job.refunded)} />}
          <BillLine label="Balance due" value={money(job.balance_due)} strong />
          {job.credit_due > 0 && <BillLine label="Owed to customer" value={money(job.credit_due)} />}
        </dl>
      </div>
    </div>
  );
}

function BillLine({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between", strong && "border-t border-stone-400 pt-1 text-[15px] font-bold")}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
