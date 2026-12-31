import { code128Widths, QUIET_ZONE } from "@/lib/barcode";
import type { PrinterSettings } from "@/lib/printer";

/**
 * Sticker labels as the printer's own dots, for printing straight to it (`lib/serial-printer.ts`).
 *
 * The Windows driver feeds paper in 3 mm steps and knows nothing of the gap between stickers,
 * so labels printed through it creep up a little on every sticker. Here each sticker is drawn at
 * the printer's resolution and the paper is fed by exactly one sticker and one gap.
 */

/** Thermal printers of both widths print 203 dots to the inch: 8 to the millimetre. */
export const DOTS_PER_MM = 8;

/** Blank border kept inside the sticker, in mm. */
const PADDING_MM = 1.5;
/** Space between two lines of a sticker, in dots. */
const LINE_GAP = 4;
const MIN_BAR = 5 * DOTS_PER_MM;
const MAX_BAR = 18 * DOTS_PER_MM;

export interface StickerText {
  kind: "text";
  text: string;
  /** Letter size in dots. */
  size: number;
  bold?: boolean;
  mono?: boolean;
  maxLines?: number;
  /** Left out when the sticker is too small for everything, highest number first. */
  drop?: number;
}

export type StickerLine = StickerText | { kind: "barcode"; value: string };

/** What goes on one sticker, top to bottom; "alignment" is the test frame. */
export type Sticker = StickerLine[] | "alignment";

/** Dots across the print head: 48 mm on 58 mm paper, 72 mm on 80 mm. */
export function headDots(settings: PrinterSettings): number {
  return settings.paperWidth === 58 ? 384 : 576;
}

/** From the top of one sticker to the top of the next, in mm. */
export function stickerPitchMm(settings: PrinterSettings): number {
  return settings.stickerHeight + settings.stickerGap;
}

const fontOf = (line: StickerText) =>
  `${line.bold ? 800 : 500} ${line.size}px ${line.mono ? "ui-monospace, Consolas, monospace" : '"Segoe UI", "Nirmala UI", Arial, sans-serif'}`;

const lineHeight = (line: StickerText) => Math.ceil(line.size * 1.15);

/** Break text into at most `maxLines` lines that fit `width`, ending in "…" when some is left out. */
export function wrapText(text: string, width: number, maxLines: number, measure: (text: string) => number): string[] {
  const shorten = (value: string) => {
    if (measure(value) <= width) return value;
    const chars = Array.from(value);
    while (chars.length > 1 && measure(`${chars.join("").trimEnd()}…`) > width) chars.pop();
    return `${chars.join("").trimEnd()}…`;
  };

  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  while (words.length && lines.length < maxLines - 1) {
    let line = words.shift()!;
    while (words.length && measure(`${line} ${words[0]}`) <= width) line += ` ${words.shift()}`;
    lines.push(shorten(line));
  }
  if (words.length) lines.push(shorten(words.join(" ")));
  return lines;
}

/** Draw one sticker centred on its middle, both ways. `rows` is the canvas height: the sticker and its gap. */
function drawSticker(ctx: CanvasRenderingContext2D, sticker: Sticker, settings: PrinterSettings, rows: number) {
  const head = headDots(settings);
  const width = settings.stickerWidth * DOTS_PER_MM;
  const height = settings.stickerHeight * DOTS_PER_MM;
  const centerX = Math.round(head / 2 + settings.shiftX * DOTS_PER_MM);
  const centerY = height / 2 + settings.shiftY * DOTS_PER_MM;
  const padding = PADDING_MM * DOTS_PER_MM;

  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, head, rows);
  ctx.fillStyle = "#000";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  if (sticker === "alignment") {
    // A frame 2 mm inside the sticker's edge, with a cross on its centre.
    const inset = 2 * DOTS_PER_MM;
    const left = Math.round(centerX - width / 2 + inset);
    const top = Math.round(centerY - height / 2 + inset);
    const w = width - inset * 2;
    const h = height - inset * 2;
    ctx.fillRect(left, top, w, 3);
    ctx.fillRect(left, top + h - 3, w, 3);
    ctx.fillRect(left, top, 3, h);
    ctx.fillRect(left + w - 3, top, 3, h);
    ctx.fillRect(centerX - 40, Math.round(centerY) - 1, 80, 3);
    ctx.fillRect(centerX - 1, Math.round(centerY) - 40, 3, 80);
    return;
  }

  // The print head may not reach the whole sticker; staying centred matters more than using it all.
  const reach = Math.min(width / 2, centerX, head - centerX);
  const textWidth = Math.max(DOTS_PER_MM, Math.min(width / 2 - padding, reach) * 2);
  const available = height - padding * 2;

  let lines = [...sticker];
  const measured = () =>
    lines.map((line) => {
      if (line.kind === "barcode") return { line, texts: [] as string[], height: MIN_BAR };
      ctx.font = fontOf(line);
      const texts = wrapText(line.text, textWidth, line.maxLines ?? 1, (text) => ctx.measureText(text).width);
      return { line, texts, height: texts.length * lineHeight(line) };
    });
  const totalOf = (blocks: { height: number }[]) => blocks.reduce((sum, block) => sum + block.height, 0) + LINE_GAP * Math.max(0, blocks.length - 1);

  let blocks = measured();
  while (totalOf(blocks) > available) {
    const next = Math.max(...lines.map((line) => (line.kind === "text" ? (line.drop ?? 0) : 0)));
    if (next <= 0) break;
    lines = lines.filter((line) => line.kind !== "text" || (line.drop ?? 0) !== next);
    blocks = measured();
  }

  // The bars take the height nothing else needs.
  const spare = Math.max(0, available - totalOf(blocks));
  for (const block of blocks) if (block.line.kind === "barcode") block.height = Math.min(MAX_BAR, block.height + spare);

  let y = Math.round(centerY - totalOf(blocks) / 2);
  for (const { line, texts, height: blockHeight } of blocks) {
    if (line.kind === "barcode") {
      drawBarcode(ctx, line.value, centerX, y, blockHeight, reach * 2);
    } else {
      ctx.font = fontOf(line);
      texts.forEach((text, index) => ctx.fillText(text, centerX, y + lineHeight(line) * (index + 0.5)));
    }
    y += blockHeight + LINE_GAP;
  }
}

/** Bars a whole number of dots wide, so every bar prints at its true width and scans first time. */
function drawBarcode(ctx: CanvasRenderingContext2D, value: string, centerX: number, top: number, height: number, room: number) {
  const widths = code128Widths(value);
  const modules = widths.reduce((sum, width) => sum + width, 0);
  const fit = room / (modules + QUIET_ZONE * 2);
  // Under two dots a module, use what room there is: uneven bars still scan better than hairlines.
  const scale = fit >= 2 ? Math.min(4, Math.floor(fit)) : fit;
  const start = Math.round(centerX - (modules * scale) / 2);
  let x = 0;
  widths.forEach((width, index) => {
    const from = Math.round(x * scale);
    x += width;
    if (index % 2 === 0) ctx.fillRect(start + from, top, Math.round(x * scale) - from, height);
  });
}

/** Draw one sticker on a canvas of the print head's width, for printing or for a preview. */
export function paintSticker(canvas: HTMLCanvasElement, sticker: Sticker, settings: PrinterSettings, rows: number) {
  canvas.width = headDots(settings);
  canvas.height = rows;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser cannot draw the label.");
  drawSticker(ctx, sticker, settings, rows);
  return ctx;
}

export interface Bitmap {
  bytesPerRow: number;
  rows: number;
  /** One bit per dot, most significant first; 1 prints black. */
  data: Uint8Array;
}

function toBitmap(ctx: CanvasRenderingContext2D): Bitmap {
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height).data;
  const bytesPerRow = width / 8;
  const data = new Uint8Array(bytesPerRow * height);
  for (let index = 0; index < width * height; index++) {
    if (pixels[index * 4] < 140) data[index >> 3] |= 128 >> (index & 7);
  }
  return { bytesPerRow, rows: height, data };
}

/** Paper rows to feed `mm`; stickers are placed from the start of the job so rounding never adds up. */
const rowsAt = (mm: number) => Math.round(mm * DOTS_PER_MM);

export function renderStickers(stickers: Sticker[], settings: PrinterSettings): Bitmap[] {
  const canvas = document.createElement("canvas");
  const pitch = stickerPitchMm(settings);
  return stickers.map((sticker, index) => toBitmap(paintSticker(canvas, sticker, settings, rowsAt((index + 1) * pitch) - rowsAt(index * pitch))));
}

/** Rows sent at a time: the strip height the printer's own driver uses. */
const BAND = 24;
/**
 * Not the setup its Windows driver sends (GS U …): this printer then swallows the next few
 * hundred bytes, which spoils the first label of every job.
 */
const RESET = [0x1b, 0x40];

function feedBytes(rows: number): number[] {
  const bytes: number[] = [];
  for (let left = rows; left > 0; left -= 255) bytes.push(0x1b, 0x4a, Math.min(255, left));
  return bytes;
}

/**
 * ESC/POS for the images one after another. An image strip (GS v 0) does not move the paper on
 * this printer: the feed (ESC J) after it does, so the feeds add up to exactly the rows drawn.
 *
 * The job is one long image cut into equal strips, blank ones included: a longer feed over the
 * gap alone comes out about 1 mm short, and labels would creep.
 */
export function encodeBitmaps(bitmaps: Bitmap[]): Uint8Array<ArrayBuffer> {
  const bytesPerRow = bitmaps[0]?.bytesPerRow ?? 0;
  const image = join(bitmaps.map((bitmap) => bitmap.data));
  const rows = bitmaps.reduce((sum, bitmap) => sum + bitmap.rows, 0);
  const parts: ArrayLike<number>[] = [RESET];
  for (let y = 0; y < rows; y += BAND) {
    const height = Math.min(BAND, rows - y);
    parts.push(
      [0x1d, 0x76, 0x30, 0, bytesPerRow & 255, bytesPerRow >> 8, height & 255, height >> 8],
      image.subarray(y * bytesPerRow, (y + height) * bytesPerRow),
      feedBytes(height),
    );
  }
  parts.push(RESET);
  return join(parts);
}

/** ESC/POS that only moves the paper. */
export function encodeFeed(mm: number): Uint8Array<ArrayBuffer> {
  return join([RESET, feedBytes(rowsAt(mm))]);
}

function join(parts: ArrayLike<number>[]): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    bytes.set(part, offset);
    offset += part.length;
  }
  return bytes;
}
