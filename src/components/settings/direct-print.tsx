"use client";

import { useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Bluetooth, Crosshair } from "lucide-react";
import { toast } from "sonner";
import { savePrinterSettings, type PrinterSettings } from "@/lib/printer";
import { canPrintDirect, connectPrinter, disconnectPrinter, feedPaper, printStickers } from "@/lib/serial-printer";
import { stickerPitchMm } from "@/lib/sticker";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";

const STEP_MM = 0.5;

/** Connect the label printer to the browser, and line the print up with the stickers. */
export function DirectPrint({ printer }: { printer: PrinterSettings }) {
  const [busy, setBusy] = useState(false);

  const run = async (job: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await job();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not reach the label printer.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-sm font-semibold text-ink">Print straight to the printer</p>
          <p className="mt-1 text-xs text-muted">
            {printer.directPrint
              ? "On. Labels and device tags go to the printer without the print dialog. Receipts still print through Windows."
              : "Keeps every label in the middle of its sticker. Pair the printer in Windows Bluetooth first, then connect and choose it in the list."}
          </p>
        </div>
        {printer.directPrint ? (
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(disconnectPrinter)}>
            Disconnect
          </Button>
        ) : (
          <Button
            size="sm"
            icon={<Bluetooth className="h-4 w-4" />}
            loading={busy}
            disabled={!canPrintDirect()}
            onClick={() => run(async () => (await connectPrinter()) && toast.success("Label printer connected"))}
          >
            Connect printer
          </Button>
        )}
      </div>

      {!canPrintDirect() && <p className="text-xs text-amber-700 dark:text-amber-300">This needs Chrome or Edge on a computer, with the app opened over https or on localhost.</p>}

      {printer.directPrint && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <GapField key={printer.stickerGap} printer={printer} />
            <Shift
              label="Left / right"
              value={printer.shiftX}
              words={["left", "right"]}
              icons={[<ArrowLeft key="less" className="h-4 w-4" />, <ArrowRight key="more" className="h-4 w-4" />]}
              onChange={(shiftX) => savePrinterSettings({ shiftX })}
            />
            <Shift
              label="Up / down"
              value={printer.shiftY}
              words={["up", "down"]}
              icons={[<ArrowUp key="less" className="h-4 w-4" />, <ArrowDown key="more" className="h-4 w-4" />]}
              onChange={(shiftY) => savePrinterSettings({ shiftY })}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              icon={<Crosshair className="h-4 w-4" />}
              disabled={busy}
              onClick={() => run(() => printStickers(["alignment", "alignment", "alignment"], printer))}
            >
              Alignment test (3 stickers)
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => feedPaper(1))}>
              Feed 1 mm
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => feedPaper(stickerPitchMm(printer)))}>
              Feed one sticker
            </Button>
          </div>

          <ol className="list-decimal space-y-1 pl-5 text-xs text-muted">
            <li>After loading a roll, feed until the top edge of a sticker is right at the print head.</li>
            <li>Print the alignment test. The frame should sit 2 mm inside the sticker on every side.</li>
            <li>All three off by the same amount: move it with the arrows.</li>
            <li>Each one higher than the last: make the gap a little bigger. Each one lower: make it smaller.</li>
          </ol>
        </>
      )}
    </div>
  );
}

function GapField({ printer }: { printer: PrinterSettings }) {
  const [gap, setGap] = useState(String(printer.stickerGap));
  return (
    <Field label="Gap between stickers (mm)" hint="Usually 2 to 3 mm.">
      {(id) => (
        <Input
          id={id}
          type="number"
          min={0}
          max={20}
          step={0.1}
          value={gap}
          onChange={(e) => setGap(e.target.value)}
          onBlur={() => (gap.trim() === "" ? setGap(String(printer.stickerGap)) : savePrinterSettings({ stickerGap: Number(gap) }))}
        />
      )}
    </Field>
  );
}

function Shift({
  label,
  value,
  words,
  icons,
  onChange,
}: {
  label: string;
  value: number;
  words: [string, string];
  icons: [React.ReactNode, React.ReactNode];
  onChange: (value: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <p className="text-[13px] font-medium text-ink-2">{label}</p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" aria-label={`Move ${words[0]} ${STEP_MM} mm`} onClick={() => onChange(value - STEP_MM)}>
          {icons[0]}
        </Button>
        <span className="tabular min-w-20 text-center text-sm text-ink">{value === 0 ? "0 mm" : `${Math.abs(value)} mm ${words[value < 0 ? 0 : 1]}`}</span>
        <Button variant="secondary" size="sm" aria-label={`Move ${words[1]} ${STEP_MM} mm`} onClick={() => onChange(value + STEP_MM)}>
          {icons[1]}
        </Button>
      </div>
    </div>
  );
}
