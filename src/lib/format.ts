import { format, formatDistanceToNowStrict, parseISO } from "date-fns";

let activeCurrency = "USD";

/** Set by the auth provider from the active company (or organization) currency. */
export function setActiveCurrency(currency: string): void {
  activeCurrency = currency || "USD";
}

export function getActiveCurrency(): string {
  return activeCurrency;
}

const moneyFormatters = new Map<string, Intl.NumberFormat>();

export function money(value: number | string | null | undefined, options: { compact?: boolean; currency?: string } = {}): string {
  const amount = Number(value ?? 0);
  const currency = options.currency ?? activeCurrency;
  const key = `${currency}:${options.compact ? "c" : "f"}`;
  let formatter = moneyFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency,
      notation: options.compact ? "compact" : "standard",
      maximumFractionDigits: options.compact ? 1 : 2,
      minimumFractionDigits: options.compact ? 0 : 2,
    });
    moneyFormatters.set(key, formatter);
  }
  return formatter.format(Number.isFinite(amount) ? amount : 0);
}

export function qty(value: number | string | null | undefined, unit?: string | null): string {
  const amount = Number(value ?? 0);
  const text = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 3 }).format(amount);
  return unit ? `${text} ${unit}` : text;
}

export function num(value: number | string | null | undefined, options: Intl.NumberFormatOptions = {}): string {
  return new Intl.NumberFormat("en-AU", { maximumFractionDigits: 1, ...options }).format(Number(value ?? 0));
}

export function compact(value: number | string | null | undefined): string {
  return new Intl.NumberFormat("en-AU", { notation: "compact", maximumFractionDigits: 1 }).format(Number(value ?? 0));
}

export function percent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}

/** Percentage change from previous to current; null when there is no baseline. */
export function delta(current: number, previous: number): number | null {
  if (!previous) return current ? null : 0;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function toDate(value: string | Date): Date {
  return typeof value === "string" ? parseISO(value) : value;
}

export function date(value: string | Date | null | undefined, pattern = "d MMM yyyy"): string {
  if (!value) return "—";
  return format(toDate(value), pattern);
}

export function dateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return format(toDate(value), "d MMM yyyy, h:mm a");
}

export function ago(value: string | Date | null | undefined): string {
  if (!value) return "—";
  return `${formatDistanceToNowStrict(toDate(value))} ago`;
}

export function today(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

/** Download rows as a CSV file. */
export function downloadCsv(filename: string, rows: Record<string, unknown>[]): void {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    const text = value === null || value === undefined ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = [headers.join(","), ...rows.map((row) => headers.map((h) => escape(row[h])).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
