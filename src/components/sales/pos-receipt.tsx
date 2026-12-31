"use client";

import type { ReactNode } from "react";
import { dateTime, money, qty } from "@/lib/format";
import { rollMarginMm, usePrinterSettings } from "@/lib/printer";
import type { SalesOrder } from "@/lib/types";
import { cn, paymentMethodLabel } from "@/lib/utils";
import { Barcode } from "@/components/ui/barcode";

/**
 * Till receipt for the 58 or 80 mm roll; on 58 mm the type is a size smaller to fit the line. `change` is the cash handed back, which is not stored
 * with the sale, so it only appears on the receipt printed at the till.
 */
export function PosReceipt({ order, change = 0 }: { order: SalesOrder; change?: number }) {
  const shop = order.company;
  const branch = order.branch;
  const address = [branch?.address, branch?.city].filter(Boolean).join(", ") || shop?.address;
  const phone = branch?.phone || shop?.phone;
  const due = Math.max(0, Math.round((order.total - order.returned_total - order.paid_total) * 100) / 100);
  const { paperWidth } = usePrinterSettings();
  const narrow = paperWidth === 58;

  return (
    <div className={cn("leading-snug text-black", narrow ? "text-[8pt]" : "text-[9pt]")} style={{ padding: `3mm ${rollMarginMm(paperWidth)}mm` }}>
      <header className="text-center">
        <p className={cn("font-extrabold", narrow ? "text-[11pt]" : "text-[13pt]")}>{shop?.name ?? branch?.name}</p>
        {shop?.legal_name && shop.legal_name !== shop.name && <p className="text-[8pt]">{shop.legal_name}</p>}
        {address && <p className="text-[8pt]">{address}</p>}
        {phone && <p className="text-[8pt]">Phone: {phone}</p>}
        {shop?.tax_number && <p className="text-[8pt]">Tax no.: {shop.tax_number}</p>}
      </header>

      <div className="my-[2mm] border-y border-dashed border-black py-[1mm] text-[8pt]">
        <Line label="Receipt" value={<span className="font-mono font-bold">{order.number}</span>} />
        <Line label="Date" value={dateTime(order.fulfilled_at ?? order.created_at)} />
        {order.creator && <Line label="Served by" value={order.creator.name} />}
        {order.customer && <Line label="Customer" value={[order.customer.name, order.customer.phone].filter(Boolean).join(" · ")} />}
      </div>

      <table className={cn("w-full border-collapse", narrow ? "text-[7.5pt]" : "text-[8.5pt]")}>
        <tbody>
          {(order.items ?? []).map((item) => (
            <tr key={item.id} className="align-top">
              <td className="pb-[1mm]">
                <span className="block font-semibold">{item.product?.name}</span>
                <span className={cn("block", narrow ? "text-[7pt]" : "text-[8pt]")}>
                  {qty(item.quantity, item.product?.unit?.short_name)} × {money(item.unit_price)}
                  {item.discount > 0 && ` − ${money(item.discount)}`}
                </span>
              </td>
              <td className="pb-[1mm] text-right font-semibold whitespace-nowrap tabular-nums">{money(item.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-[1mm] space-y-[0.5mm] border-t border-dashed border-black pt-[1mm] tabular-nums">
        <Line label="Subtotal" value={money(order.subtotal)} />
        {order.discount_total > 0 && <Line label="Discount" value={`−${money(order.discount_total)}`} />}
        {order.tax_total > 0 && <Line label="Tax" value={money(order.tax_total)} />}
        <Line label="Total" value={money(order.total)} strong narrow={narrow} />
        {order.returned_total > 0 && <Line label="Returned" value={`−${money(order.returned_total)}`} />}
        {(order.payments ?? []).map((payment) => (
          <Line
            key={payment.id}
            label={[payment.kind === "refund" && "Given back", paymentMethodLabel(payment.method), payment.reference].filter(Boolean).join(" · ")}
            value={money(Math.abs(payment.amount))}
          />
        ))}
        {change > 0 && <Line label="Change" value={money(change)} />}
        {due > 0 && <Line label="Balance due" value={money(due)} strong narrow={narrow} />}
      </div>

      <Barcode value={order.number} height="9mm" className="mx-auto mt-[3mm] w-full max-w-[52mm]" />
      <p className="mt-[2mm] text-center text-[8pt]">Thank you for shopping with us.</p>
      <p className="text-center text-[7pt]">Please keep this receipt for returns and warranty.</p>
    </div>
  );
}

function Line({ label, value, strong, narrow }: { label: ReactNode; value: ReactNode; strong?: boolean; narrow?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-2", strong && "font-extrabold", strong && (narrow ? "text-[10pt]" : "text-[11pt]"))}>
      <span className="min-w-0 truncate">{label}</span>
      <span className="shrink-0 text-right">{value}</span>
    </div>
  );
}
