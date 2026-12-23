"use client";

import { useSyncExternalStore } from "react";

/** Roll widths thermal receipt printers take. */
export type PaperWidth = 58 | 80;

/** What labels and device tags print on: the plain receipt roll, or die-cut stickers with a gap between them. */
export type LabelPaper = "roll" | "sticker";

export interface PrinterSettings {
  paperWidth: PaperWidth;
  labelPaper: LabelPaper;
  /** Size of one die-cut sticker, in mm, when `labelPaper` is "sticker". */
  stickerWidth: number;
  stickerHeight: number;
}

export const DEFAULT_PRINTER_SETTINGS: PrinterSettings = { paperWidth: 80, labelPaper: "roll", stickerWidth: 40, stickerHeight: 30 };

/** Sticker rolls commonly sold for 58 mm and 80 mm label printers, width × height in mm. */
export const STICKER_SIZES: [number, number][] = [
  [30, 20],
  [40, 20],
  [40, 30],
  [40, 40],
  [50, 20],
  [50, 25],
  [50, 30],
  [50, 40],
  [57, 30],
  [57, 40],
  [60, 40],
  [70, 50],
];

/** Blank strip the print head cannot reach on each side: 80 mm paper prints 72 mm, 58 mm prints 48 mm. */
export function rollMarginMm(width: PaperWidth): number {
  return width === 58 ? 5 : 4;
}

const KEY = "clutch.printer-settings";
const listeners = new Set<() => void>();

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, Math.round(number))) : fallback;
}

function normalize(value: Partial<PrinterSettings>): PrinterSettings {
  const paperWidth: PaperWidth = value.paperWidth === 58 || value.paperWidth === 80 ? value.paperWidth : DEFAULT_PRINTER_SETTINGS.paperWidth;
  return {
    paperWidth,
    labelPaper: value.labelPaper === "sticker" ? "sticker" : "roll",
    // A sticker can be no wider than the roll it comes on.
    stickerWidth: clamp(value.stickerWidth, 15, paperWidth, Math.min(DEFAULT_PRINTER_SETTINGS.stickerWidth, paperWidth)),
    stickerHeight: clamp(value.stickerHeight, 10, 150, DEFAULT_PRINTER_SETTINGS.stickerHeight),
  };
}

let cachedRaw: string | null | undefined;
let cached = DEFAULT_PRINTER_SETTINGS;

function snapshot(): PrinterSettings {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    // Storage blocked: fall back to the defaults.
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      cached = normalize(raw ? JSON.parse(raw) : {});
    } catch {
      cached = DEFAULT_PRINTER_SETTINGS;
    }
  }
  return cached;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => event.key === KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * The printer set up on this computer. Kept in the browser, not the account: each till or
 * counter has its own printer, and the same login may be used at several.
 */
export function usePrinterSettings(): PrinterSettings {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_PRINTER_SETTINGS);
}

export function savePrinterSettings(patch: Partial<PrinterSettings>) {
  const next = normalize({ ...snapshot(), ...patch });
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}
