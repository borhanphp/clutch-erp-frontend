"use client";

import { date } from "@/lib/format";
import { rollMarginMm, usePrinterSettings } from "@/lib/printer";
import type { Sticker } from "@/lib/sticker";
import type { ServiceJob } from "@/lib/types";
import { Barcode } from "@/components/ui/barcode";
import { StickerPage } from "@/components/documents/print-area";

/** The device tag for printing straight to the printer. */
export function deviceTagSticker(job: ServiceJob): Sticker {
  const device = [job.device_brand, job.device_model].filter(Boolean).join(" ");
  const text = (value: string | null | undefined, line: { size: number; drop?: number; bold?: boolean; mono?: boolean }) =>
    value ? [{ kind: "text" as const, text: value, ...line }] : [];
  return [
    ...text(job.number, { size: 30, bold: true, mono: true }),
    { kind: "barcode", value: job.number },
    ...text(job.customer_name, { size: 23, bold: true }),
    ...text(job.customer_phone, { size: 21, mono: true, drop: 1 }),
    ...text([device, date(job.received_date, "d MMM")].filter(Boolean).join(" · "), { size: 20, drop: 2 }),
  ];
}

/**
 * Sticker or slip that stays with the device on the bench: a die-cut sticker when the printer
 * is set up for stickers, otherwise a slip on the 58 or 80 mm roll. Scanning its barcode (the
 * job number) opens the job; at pickup it is matched to the customer's receiving copy, which
 * carries the same barcode.
 */
export function DeviceTag({ job, preview }: { job: ServiceJob; preview?: boolean }) {
  const printer = usePrinterSettings();
  const device = [job.device_brand, job.device_model].filter(Boolean).join(" ");

  if (printer.labelPaper === "sticker") {
    const height = printer.stickerHeight;
    // Small stickers keep what is needed to find the device: number, barcode, owner, model.
    const roomy = height >= 40;
    const barHeight = Math.min(14, Math.max(5, height - (roomy ? 24 : 13)));
    return (
      <StickerPage preview={preview}>
        <div className="flex h-full flex-col overflow-hidden p-[1.5mm] text-[7pt] leading-tight">
          <div className="flex items-baseline justify-between gap-1">
            <span className="truncate font-mono text-[9.5pt] font-extrabold tracking-tight">{job.number}</span>
            <span className="shrink-0 text-[6pt]">{date(job.received_date, "d MMM")}</span>
          </div>
          <Barcode value={job.number} height={`${barHeight}mm`} className="mt-[0.5mm]" showText={false} />
          <p className="mt-[0.5mm] truncate text-[7.5pt] font-bold">
            {job.customer_name}
            {!roomy && job.customer_phone && <span className="font-mono font-normal"> · {job.customer_phone}</span>}
          </p>
          {roomy && <p className="truncate font-mono">{job.customer_phone}</p>}
          {device && <p className="truncate">{device}</p>}
          {roomy && job.imei_1 && <p className="truncate font-mono text-[6.5pt]">IMEI {job.imei_1}</p>}
          {roomy && <p className="line-clamp-2">{job.problem}</p>}
        </div>
      </StickerPage>
    );
  }

  return (
    <div className="py-[3mm] text-[11px] leading-snug text-black" style={{ paddingInline: `${rollMarginMm(printer.paperWidth)}mm` }}>
      <div className="flex items-baseline justify-between gap-2 border-b border-black pb-1">
        <span className="font-mono text-[17px] font-extrabold tracking-tight">{job.number}</span>
        <span className="text-[10px]">In {date(job.received_date, "d MMM")}</span>
      </div>
      <Barcode value={job.number} height="11mm" className="mt-1.5" textClassName="sr-only" />
      <p className="mt-1.5 truncate text-[13px] font-bold">{job.customer_name}</p>
      <p className="font-mono">{job.customer_phone}</p>
      <p className="mt-1 truncate font-semibold">{device}</p>
      {job.imei_1 && <p className="font-mono text-[10px]">IMEI {job.imei_1}</p>}
      <p className="mt-1 line-clamp-2">{job.problem}</p>
      {job.estimated_delivery_date && <p className="mt-1 font-semibold">Due {date(job.estimated_delivery_date, "EEE d MMM")}</p>}
    </div>
  );
}
