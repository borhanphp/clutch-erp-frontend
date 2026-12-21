"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Paper width of the shop's thermal roll printer. */
export const ROLL_WIDTH_MM = 80;

/**
 * What gets printed on an 80 mm thermal roll: receipts, device tags and product labels.
 *
 * It sits off screen at the paper's width so its height can be measured, and while `active`
 * it sets the printed page to exactly that size — no blank paper fed after a receipt, no
 * page breaks inside a sheet of labels. The page rule is removed again once printed, so it
 * never affects A4 documents printed from other pages.
 */
export function RollPrintArea({ active, children, className }: { active: boolean; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!active || !ref.current) return;
    const heightMm = Math.ceil((ref.current.scrollHeight * 25.4) / 96) + 1;
    const style = document.createElement("style");
    style.textContent = `@page { size: ${ROLL_WIDTH_MM}mm ${heightMm}mm; margin: 0; }`;
    document.head.appendChild(style);
    return () => style.remove();
  });

  return (
    <div
      ref={ref}
      aria-hidden
      style={{ width: `${ROLL_WIDTH_MM}mm` }}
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
