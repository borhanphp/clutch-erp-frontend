import { money } from "@/lib/format";
import { Barcode } from "@/components/ui/barcode";
import { ROLL_WIDTH_MM } from "@/components/documents/print-area";

/** Thermal printers cannot print the outer 4 mm of an 80 mm roll. */
const SIDE_MARGIN_MM = 4;
const GAP_MM = 2;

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

/**
 * Price labels laid out on the 80 mm roll, one or two across, in the order given.
 * The price shown is what the customer pays, tax included.
 */
export function LabelSheet({ labels, settings, shopName }: { labels: LabelProduct[]; settings: LabelSettings; shopName?: string }) {
  const widthMm = (ROLL_WIDTH_MM - SIDE_MARGIN_MM * 2 - GAP_MM * (settings.columns - 1)) / settings.columns;
  // Room left for the bars after two lines of name, the code under the bars and the price.
  const barHeightMm = Math.max(6, settings.heightMm - (settings.showPrice ? 16 : 11) - (settings.showShop ? 2.5 : 0));

  return (
    <div
      className="grid content-start text-black"
      style={{
        padding: `${GAP_MM}mm ${SIDE_MARGIN_MM}mm`,
        gap: `${GAP_MM}mm`,
        gridTemplateColumns: `repeat(${settings.columns}, ${widthMm}mm)`,
      }}
    >
      {labels.map((product, index) => (
        <div
          key={`${product.id}-${index}`}
          className="flex flex-col overflow-hidden px-[1mm] pt-[0.8mm] text-center leading-tight break-inside-avoid"
          style={{ height: `${settings.heightMm}mm` }}
        >
          {settings.showShop && shopName && <p className="truncate text-[6.5pt] tracking-wide uppercase">{shopName}</p>}
          <p className="line-clamp-2 shrink-0 text-[7.5pt] font-semibold">{product.name}</p>
          <Barcode value={labelCode(product)} height={`${barHeightMm}mm`} className="mt-auto" textClassName="text-[6.5pt] tracking-normal" />
          {settings.showPrice && <p className="mt-[0.5mm] text-[10pt] font-extrabold">{money(product.sell_price * (1 + product.tax_rate / 100))}</p>}
        </div>
      ))}
    </div>
  );
}
