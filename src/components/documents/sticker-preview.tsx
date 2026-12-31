"use client";

import { useEffect, useRef } from "react";
import { usePrinterSettings } from "@/lib/printer";
import { DOTS_PER_MM, headDots, paintSticker, type Sticker } from "@/lib/sticker";

/** A sticker at actual size, drawn exactly as it is sent to the printer. */
export function StickerPreview({ sticker }: { sticker: Sticker }) {
  const printer = usePrinterSettings();
  const ref = useRef<HTMLCanvasElement>(null);
  // On screen the sticker is always straight: the shifts only make up for how the roll sits in the printer.
  const shiftX = headDots(printer) / 2 / DOTS_PER_MM - printer.stickerWidth / 2;

  useEffect(() => {
    if (ref.current) paintSticker(ref.current, sticker, { ...printer, shiftY: 0 }, printer.stickerHeight * DOTS_PER_MM);
  }, [sticker, printer]);

  return (
    <div
      className="relative mx-auto overflow-hidden rounded-[1.2mm] bg-white shadow-sm ring-1 ring-black/15"
      style={{ width: `${printer.stickerWidth}mm`, height: `${printer.stickerHeight}mm` }}
    >
      <canvas
        ref={ref}
        className="absolute top-0 max-w-none"
        style={{ left: `${-(shiftX + printer.shiftX)}mm`, width: `${headDots(printer) / DOTS_PER_MM}mm`, height: `${printer.stickerHeight}mm` }}
      />
    </div>
  );
}
