"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePrinterSettings } from "@/lib/printer";
import { cn } from "@/lib/utils";

/** Set the printed page size while `active`, and take the rule away again afterwards so it never affects A4 documents. */
function usePageSize(active: boolean, size: () => string | null) {
  useLayoutEffect(() => {
    if (!active) return;
    const value = size();
    if (!value) return;
    const style = document.createElement("style");
    style.textContent = `@page { size: ${value}; margin: 0; }`;
    document.head.appendChild(style);
    return () => style.remove();
  });
}

/**
 * What gets printed on the thermal roll (58 or 80 mm, as set up in Printer settings):
 * receipts, and labels and device tags when they are not on stickers.
 *
 * It sits off screen at the paper's width so its height can be measured, and while `active`
 * it sets the printed page to exactly that size — no blank paper fed after a receipt, no
 * page breaks inside a sheet of labels.
 */
export function RollPrintArea({ active, children, className }: { active: boolean; children: ReactNode; className?: string }) {
  const { paperWidth } = usePrinterSettings();
  const ref = useRef<HTMLDivElement>(null);

  usePageSize(active, () => (ref.current ? `${paperWidth}mm ${Math.ceil((ref.current.scrollHeight * 25.4) / 96) + 1}mm` : null));

  return (
    <div
      ref={ref}
      aria-hidden
      style={{ width: `${paperWidth}mm` }}
      className={cn(
        "pointer-events-none fixed top-0 -left-[200mm] bg-white text-black [print-color-adjust:exact] [-webkit-print-color-adjust:exact]",
        "print:pointer-events-auto print:static",
        !active && "print:hidden",
        className,
      )}
    >
      {children}
    </div>
  );
}

/**
 * Die-cut sticker labels: each child is a `StickerPage`, printed one per page of exactly the
 * sticker's size, so the printer feeds to the next gap after every sticker.
 */
export function StickerPrintArea({ active, children }: { active: boolean; children: ReactNode }) {
  const { stickerWidth, stickerHeight } = usePrinterSettings();
  usePageSize(active, () => `${stickerWidth}mm ${stickerHeight}mm`);

  return (
    <div aria-hidden className={cn("hidden bg-white text-black [print-color-adjust:exact] [-webkit-print-color-adjust:exact]", active && "print:block")}>
      {children}
    </div>
  );
}

/** Labels and device tags print on stickers or on the plain roll, whichever this computer's printer is set up for. */
export function LabelPrintArea({ active, children }: { active: boolean; children: ReactNode }) {
  const { labelPaper } = usePrinterSettings();
  return labelPaper === "sticker" ? <StickerPrintArea active={active}>{children}</StickerPrintArea> : <RollPrintArea active={active}>{children}</RollPrintArea>;
}

/**
 * One sticker. Printed, it fills one page (a hair shorter, so rounding never spills onto a
 * blank second sticker); in a preview it is drawn as a sticker on its backing paper.
 */
export function StickerPage({ preview, className, children }: { preview?: boolean; className?: string; children: ReactNode }) {
  const { stickerWidth, stickerHeight } = usePrinterSettings();
  return (
    <div
      className={cn(
        "overflow-hidden bg-white text-black",
        preview ? "mx-auto rounded-[1.2mm] shadow-sm ring-1 ring-black/15" : "break-after-page last:break-after-auto",
        className,
      )}
      style={{ width: `${stickerWidth}mm`, height: preview ? `${stickerHeight}mm` : `calc(${stickerHeight}mm - 0.4mm)` }}
    >
      {children}
    </div>
  );
}
