import { date } from "@/lib/format";
import type { ServiceJob } from "@/lib/types";
import { Barcode } from "@/components/ui/barcode";

/**
 * Sticker or slip that stays with the device on the bench, printed on the 80 mm roll.
 * Scanning its barcode (the job number) opens the job; at pickup it is matched to the
 * customer's receiving copy, which carries the same barcode.
 */
export function DeviceTag({ job }: { job: ServiceJob }) {
  const device = [job.device_brand, job.device_model].filter(Boolean).join(" ");

  return (
    <div className="px-[4mm] py-[3mm] text-[11px] leading-snug text-black">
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
