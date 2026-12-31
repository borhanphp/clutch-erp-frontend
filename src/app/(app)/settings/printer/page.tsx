"use client";

import { useState, type ReactNode } from "react";
import { Check, Printer, ReceiptText, Tag } from "lucide-react";
import { dateTime } from "@/lib/format";
import { usePrintQueue } from "@/lib/hooks";
import { rollMarginMm, savePrinterSettings, STICKER_SIZES, usePrinterSettings, type PrinterSettings } from "@/lib/printer";
import { printsDirect, printStickers } from "@/lib/serial-printer";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/misc";
import { Barcode } from "@/components/ui/barcode";
import { LabelPrintArea, RollPrintArea } from "@/components/documents/print-area";
import { DEFAULT_LABEL_SETTINGS, LabelSheet, priceSticker, type LabelProduct } from "@/components/catalog/label-sheet";
import { DirectPrint } from "@/components/settings/direct-print";

const SAMPLE_LABELS: LabelProduct[] = [
  { id: -1, name: "Test label — sample product", sku: "TEST-001", barcode: "2000000000015", sell_price: 1250, tax_rate: 0 },
  { id: -2, name: "Second test label", sku: "TEST-002", barcode: "2000000000022", sell_price: 99, tax_rate: 0 },
];

export default function PrinterSettingsPage() {
  const printer = usePrinterSettings();
  const { printing, active, print } = usePrintQueue<"receipt" | "labels">(true, [], (item) =>
    item === "labels" && printsDirect(printer) ? printStickers(SAMPLE_LABELS.map((label) => priceSticker(label, DEFAULT_LABEL_SETTINGS)), printer) : null,
  );

  return (
    <>
      <div className="space-y-6 print:hidden">
        <PageHeader
          title="Printer setup"
          description="The thermal printer used at this computer for receipts, price labels and device tags. Saved in this browser, so each counter can have its own."
          breadcrumbs={[{ label: "Settings" }, { label: "Printer" }]}
        />

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="space-y-6 xl:col-span-2">
            <Card>
              <CardHeader title="Paper width" description="The width of the roll your printer takes. It is printed on the printer or its box." icon={<Printer className="h-[18px] w-[18px]" />} />
              <CardBody className="grid grid-cols-1 gap-3 pt-0 sm:grid-cols-2">
                <Choice selected={printer.paperWidth === 58} onClick={() => savePrinterSettings({ paperWidth: 58 })} title="58 mm" description="Portable and mini label/receipt printers. Prints 48 mm wide." />
                <Choice selected={printer.paperWidth === 80} onClick={() => savePrinterSettings({ paperWidth: 80 })} title="80 mm" description="Counter receipt printers. Prints 72 mm wide." />
              </CardBody>
            </Card>

            <Card>
              <CardHeader
                title="Labels and device tags"
                description="What is loaded in the printer when you print price labels and device tags. Receipts always need the plain roll."
                icon={<Tag className="h-[18px] w-[18px]" />}
              />
              <CardBody className="space-y-4 pt-0">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Choice
                    selected={printer.labelPaper === "roll"}
                    onClick={() => savePrinterSettings({ labelPaper: "roll" })}
                    title="Plain roll"
                    description="Labels print one after another on the receipt roll; cut or tear them apart."
                  />
                  <Choice
                    selected={printer.labelPaper === "sticker"}
                    onClick={() => savePrinterSettings({ labelPaper: "sticker" })}
                    title="Sticker labels"
                    description="Die-cut stickers with a gap between them. One label per sticker."
                  />
                </div>
                {printer.labelPaper === "sticker" && <StickerSize key={`${printer.paperWidth}-${printer.stickerWidth}-${printer.stickerHeight}`} printer={printer} />}
                {printer.labelPaper === "sticker" && <DirectPrint printer={printer} />}
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="Test print" description="Check the printout fits before printing real receipts and labels." />
              <CardBody className="flex flex-wrap gap-3 pt-0">
                <Button variant="secondary" icon={<ReceiptText className="h-4 w-4" />} onClick={() => print("receipt")}>
                  Test receipt ({printer.paperWidth} mm roll)
                </Button>
                <Button variant="secondary" icon={<Tag className="h-4 w-4" />} onClick={() => print("labels")}>
                  Test labels ({printer.labelPaper === "sticker" ? `${printer.stickerWidth} × ${printer.stickerHeight} mm stickers` : `${printer.paperWidth} mm roll`})
                </Button>
              </CardBody>
            </Card>
          </div>

          <Card className="h-fit">
            <CardHeader title="Connecting the printer" description="One-time setup on this computer." />
            <CardBody className="pt-0">
              <ol className="list-decimal space-y-3 pl-5 text-[13px] text-ink-2">
                <li>
                  Connect it with the <strong>USB cable</strong> and install its Windows driver (from the seller or the maker&apos;s website). It should then appear in Windows
                  under <em>Settings → Bluetooth &amp; devices → Printers &amp; scanners</em>. A printer that only works from a phone app cannot print from a browser.
                </li>
                <li>
                  For stickers, use <em>Print straight to the printer</em> on this page. It needs no paper size in Windows and keeps every label on its sticker; many
                  printers&apos; Windows drivers are made for receipts and let labels creep off the stickers.
                </li>
                <li>
                  When printing from here the first time, pick the printer, open <em>More settings</em>, set <em>Margins</em> to <em>None</em>, <em>Scale</em> to 100 and turn off{" "}
                  <em>Headers and footers</em>. Chrome and Edge remember this.
                </li>
                <li>
                  Run both test prints. If the edges are cut off, check the paper width above and the paper size in the printer preferences.
                </li>
                <li>
                  To print without the dialog every time, start Chrome or Edge with <code className="rounded bg-surface-3 px-1 font-mono text-xs">--kiosk-printing</code>{" "}
                  added to its shortcut. Everything then goes to the Windows default printer.
                </li>
              </ol>
            </CardBody>
          </Card>
        </div>
      </div>

      {printing === "receipt" && (
        <RollPrintArea active={active}>
          <TestReceipt paperWidth={printer.paperWidth} />
        </RollPrintArea>
      )}
      {printing === "labels" && (
        <LabelPrintArea active={active}>
          <LabelSheet labels={SAMPLE_LABELS} settings={DEFAULT_LABEL_SETTINGS} />
        </LabelPrintArea>
      )}
    </>
  );
}

function Choice({ selected, onClick, title, description }: { selected: boolean; onClick: () => void; title: string; description: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "relative rounded-xl border p-4 text-left transition-colors",
        selected ? "border-brand bg-brand/5 ring-1 ring-brand" : "border-line hover:border-line-strong hover:bg-surface-2",
      )}
    >
      {selected && (
        <span className="absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-on-brand">
          <Check className="h-3 w-3" />
        </span>
      )}
      <span className="block pr-6 text-sm font-semibold text-ink">{title}</span>
      <span className="mt-1 block text-xs text-muted">{description}</span>
    </button>
  );
}

/** Sticker size: a common roll size, or any width and height. */
function StickerSize({ printer }: { printer: PrinterSettings }) {
  const sizes = STICKER_SIZES.filter(([width]) => width <= printer.paperWidth);
  const current = `${printer.stickerWidth}x${printer.stickerHeight}`;
  const [custom, setCustom] = useState(!sizes.some(([width, height]) => `${width}x${height}` === current));
  const [width, setWidth] = useState(String(printer.stickerWidth));
  const [height, setHeight] = useState(String(printer.stickerHeight));

  const saveCustom = () => savePrinterSettings({ stickerWidth: Number(width) || printer.stickerWidth, stickerHeight: Number(height) || printer.stickerHeight });

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <Field label="Sticker size" hint="Width × height of one sticker, as on the roll's box.">
        {(id) => (
          <Select
            id={id}
            value={custom ? "custom" : current}
            onChange={(event) => {
              if (event.target.value === "custom") return setCustom(true);
              const [w, h] = event.target.value.split("x").map(Number);
              setCustom(false);
              savePrinterSettings({ stickerWidth: w, stickerHeight: h });
            }}
          >
            {sizes.map(([w, h]) => (
              <option key={`${w}x${h}`} value={`${w}x${h}`}>
                {w} × {h} mm
              </option>
            ))}
            <option value="custom">Other size…</option>
          </Select>
        )}
      </Field>
      {custom && (
        <>
          <Field label="Width (mm)" hint={`Up to ${printer.paperWidth} mm.`}>
            {(id) => <Input id={id} type="number" min={15} max={printer.paperWidth} value={width} onChange={(e) => setWidth(e.target.value)} onBlur={saveCustom} />}
          </Field>
          <Field label="Height (mm)">
            {(id) => <Input id={id} type="number" min={10} max={150} value={height} onChange={(e) => setHeight(e.target.value)} onBlur={saveCustom} />}
          </Field>
        </>
      )}
    </div>
  );
}

/** A slip showing the printable area: the box should print with all four sides visible. */
function TestReceipt({ paperWidth }: { paperWidth: 58 | 80 }) {
  const { company } = useSession();
  const margin = rollMarginMm(paperWidth);
  return (
    <div className="py-[3mm] text-[9pt] leading-snug text-black" style={{ paddingInline: `${margin}mm` }}>
      <div className="border border-black p-[2mm] text-center">
        <p className="text-[12pt] font-extrabold">{company.name}</p>
        <p className="font-bold">Printer test</p>
        <p className="text-[8pt]">
          {paperWidth} mm paper · {paperWidth - margin * 2} mm printed
        </p>
        <p className="text-[8pt]">{dateTime(new Date().toISOString())}</p>
      </div>
      <p className="mt-[2mm] text-center text-[8pt]">All four sides of the box above should be visible.</p>
      <Barcode value="TEST-12345" height="9mm" className="mx-auto mt-[2mm] w-full max-w-[52mm]" />
      <p className="mt-[2mm] text-center text-[8pt]">Scan this barcode to test the scanner.</p>
    </div>
  );
}
