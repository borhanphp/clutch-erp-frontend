"use client";

import { money } from "@/lib/format";
import { rollMarginMm, usePrinterSettings } from "@/lib/printer";
import { cn } from "@/lib/utils";
import { Barcode } from "@/components/ui/barcode";
import { StickerPage } from "@/components/documents/print-area";

const GAP_MM = 2;
/** Blank border kept inside a die-cut sticker, so a slightly misaligned print is not cut off. */
const STICKER_PADDING_MM = 1.5;

export interface LabelSettings {
  columns: 1 | 2;
  heightMm: number;
  showPrice: boolean;
  showShop: boolean;
}

export const DEFAULT_LABEL_SETTINGS: LabelSettings = { columns: 2, heightMm: 25, showPrice: true, showShop: false };

export interface LabelProduct {
  id: number;
  name: string;
  sku: string;
  barcode: string | null;
  sell_price: number;
  tax_rate: number;
}

/** What the label's barcode carries: the product barcode, or the SKU when it has none (scans match either). */
export function labelCode(product: LabelProduct): string {
  return product.barcode || product.sku;
}

/** Width of one label printed on the plain roll. */
export function rollLabelWidthMm(paperWidth: 58 | 80, columns: 1 | 2): number {
  return (paperWidth - rollMarginMm(paperWidth) * 2 - GAP_MM * (columns - 1)) / columns;
}

/**
 * Price labels in the order given: on die-cut stickers one per sticker, or on the plain roll
 * one or two across, depending on how this computer's printer is set up. The price shown is
 * what the customer pays, tax included. `preview` draws stickers on screen with a gap between.
 */
export function LabelSheet({ labels, settings, shopName, preview }: { labels: LabelProduct[]; settings: LabelSettings; shopName?: string; preview?: boolean }) {
  const printer = usePrinterSettings();

  if (printer.labelPaper === "sticker") {
    return (
      <div className={cn(preview && "space-y-[2.5mm]")}>
        {labels.map((product, index) => (
          <StickerPage key={`${product.id}-${index}`} preview={preview}>
            <Label product={product} settings={settings} shopName={shopName} heightMm={printer.stickerHeight} padding={STICKER_PADDING_MM} />
          </StickerPage>
        ))}
      </div>
    );
  }

  const margin = rollMarginMm(printer.paperWidth);
  const widthMm = rollLabelWidthMm(printer.paperWidth, settings.columns);
  return (
    <div
      className="grid content-start text-black"
      style={{ padding: `${GAP_MM}mm ${margin}mm`, gap: `${GAP_MM}mm`, gridTemplateColumns: `repeat(${settings.columns}, ${widthMm}mm)` }}
    >
      {labels.map((product, index) => (
        <div key={`${product.id}-${index}`} className="break-inside-avoid" style={{ height: `${settings.heightMm}mm` }}>
          <Label product={product} settings={settings} shopName={shopName} heightMm={settings.heightMm} padding={0.8} />
        </div>
      ))}
    </div>
  );
}

function Label({ product, settings, shopName, heightMm, padding }: { product: LabelProduct; settings: LabelSettings; shopName?: string; heightMm: number; padding: number }) {
  const nameLines = heightMm < 25 ? 1 : 2;
  const showShop = settings.showShop && !!shopName && heightMm >= 25;
  // Room left for the bars after the name, the code under the bars, the price and the padding.
  const reserved = padding * 2 + nameLines * 3.3 + 3 + (settings.showPrice ? 4.8 : 0) + (showShop ? 2.6 : 0);
  const barHeightMm = Math.min(18, Math.max(5, heightMm - reserved));

  return (
    <div className="flex h-full flex-col overflow-hidden text-center leading-tight" style={{ padding: `${padding}mm` }}>
      {showShop && <p className="truncate text-[6.5pt] tracking-wide uppercase">{shopName}</p>}
      <p className={cn("shrink-0 text-[7.5pt] font-semibold", nameLines === 1 ? "truncate" : "line-clamp-2")}>{product.name}</p>
      <Barcode value={labelCode(product)} height={`${barHeightMm}mm`} className="mt-auto" textClassName="text-[6.5pt] tracking-normal" />
      {settings.showPrice && <p className="mt-[0.5mm] text-[10pt] font-extrabold">{money(product.sell_price * (1 + product.tax_rate / 100))}</p>}
    </div>
  );
}
