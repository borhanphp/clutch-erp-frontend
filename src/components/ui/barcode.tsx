import { code128Widths, QUIET_ZONE } from "@/lib/barcode";
import { cn } from "@/lib/utils";

interface BarcodeProps {
  value: string;
  /** Bar height, any CSS length. */
  height?: string;
  /** Print the code in plain text under the bars. */
  showText?: boolean;
  className?: string;
  textClassName?: string;
}

/**
 * A Code 128 barcode drawn as SVG, so it stays sharp on thermal and laser printers.
 * It stretches to the width of its container; the quiet zone either side is built in.
 */
export function Barcode({ value, height = "12mm", showText = true, className, textClassName }: BarcodeProps) {
  const widths = code128Widths(value);
  const total = widths.reduce((sum, width) => sum + width, 0) + QUIET_ZONE * 2;

  let x = QUIET_ZONE;
  let path = "";
  widths.forEach((width, index) => {
    if (index % 2 === 0) path += `M${x} 0h${width}v1h-${width}z`;
    x += width;
  });

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <svg
        viewBox={`0 0 ${total} 1`}
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        role="img"
        aria-label={`Barcode ${value}`}
        className="block w-full"
        style={{ height }}
      >
        <rect width={total} height={1} fill="#fff" />
        <path d={path} fill="#000" />
      </svg>
      {showText && <span className={cn("mt-0.5 font-mono text-[10px] leading-none tracking-[0.12em] text-black", textClassName)}>{value}</span>}
    </div>
  );
}
