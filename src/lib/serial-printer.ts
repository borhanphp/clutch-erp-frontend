"use client";

import { savePrinterSettings, type PrinterSettings } from "@/lib/printer";
import { encodeBitmaps, encodeFeed, renderStickers, type Sticker } from "@/lib/sticker";

/** The parts of the Web Serial API used here; TypeScript does not ship its types. */
interface SerialPort {
  readonly writable: WritableStream<Uint8Array<ArrayBuffer>> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  forget?(): Promise<void>;
}
interface Serial {
  getPorts(): Promise<SerialPort[]>;
  requestPort(): Promise<SerialPort>;
}

function serial(): Serial | undefined {
  return typeof navigator === "undefined" ? undefined : (navigator as Navigator & { serial?: Serial }).serial;
}

/** Chrome and Edge on a computer, on https or localhost, can talk to the printer's port. */
export function canPrintDirect(): boolean {
  return serial() !== undefined;
}

/** Whether stickers go straight to the printer on this computer, instead of through the print dialog. */
export function printsDirect(settings: PrinterSettings): boolean {
  return settings.labelPaper === "sticker" && settings.directPrint;
}

const UNREACHABLE = "Could not reach the label printer. Check it is switched on and not busy with another print, then try again.";

async function write(port: SerialPort, bytes: Uint8Array<ArrayBuffer>) {
  try {
    // Bluetooth ignores the speed; it only matters to a USB serial cable.
    await port.open({ baudRate: 115200 });
  } catch {
    throw new Error(UNREACHABLE);
  }
  try {
    const writer = port.writable?.getWriter();
    if (!writer) throw new Error(UNREACHABLE);
    try {
      await writer.write(bytes);
      await writer.close();
    } finally {
      writer.releaseLock();
    }
    // Let the last bytes leave the Bluetooth link before it is dropped.
    await new Promise((resolve) => setTimeout(resolve, 500));
  } catch {
    throw new Error("The connection to the label printer was lost while printing.");
  } finally {
    // Closed after every job, so receipts can still print through Windows on the same port.
    await port.close().catch(() => undefined);
  }
}

/** Jobs wait for each other: the port takes one at a time. */
let last: Promise<unknown> = Promise.resolve();

function send(bytes: Uint8Array<ArrayBuffer>): Promise<void> {
  const job = last.then(async () => {
    const [port] = (await serial()?.getPorts()) ?? [];
    if (!port) throw new Error("The label printer is not connected in this browser. Connect it under Settings → Printer.");
    await write(port, bytes);
  });
  last = job.catch(() => undefined);
  return job;
}

/**
 * Ask which port the printer is on and remember it. Must be called from a click.
 * Returns false when the browser's list is closed without choosing.
 */
export async function connectPrinter(): Promise<boolean> {
  const api = serial();
  if (!api) throw new Error("This browser cannot print straight to the printer. Use Chrome or Edge on a computer.");
  let port: SerialPort;
  try {
    port = await api.requestPort();
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotFoundError") return false;
    throw error;
  }
  // Only the port just chosen stays allowed, so there is never a doubt which one prints.
  for (const other of await api.getPorts()) if (other !== port) await other.forget?.();
  await send(encodeFeed(0));
  savePrinterSettings({ directPrint: true });
  return true;
}

export async function disconnectPrinter(): Promise<void> {
  savePrinterSettings({ directPrint: false });
  for (const port of (await serial()?.getPorts()) ?? []) await port.forget?.();
}

export function printStickers(stickers: Sticker[], settings: PrinterSettings): Promise<void> {
  return send(encodeBitmaps(renderStickers(stickers, settings)));
}

export function feedPaper(mm: number): Promise<void> {
  return send(encodeFeed(mm));
}
