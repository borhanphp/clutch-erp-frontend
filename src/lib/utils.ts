import { clsx, type ClassValue } from "clsx";
import type { PaymentMethod } from "@/lib/types";

export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

/** Convert a form value into a number, treating empty strings as null. */
export function toNumber(value: string | number | null | undefined): number | null {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export const STATUS_STYLES: Record<string, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "slate" },
  ordered: { label: "Ordered", tone: "blue" },
  partial: { label: "Partially received", tone: "amber" },
  received: { label: "Received", tone: "green" },
  confirmed: { label: "Confirmed", tone: "blue" },
  fulfilled: { label: "Fulfilled", tone: "green" },
  in_transit: { label: "In transit", tone: "violet" },
  cancelled: { label: "Cancelled", tone: "red" },
};

export const MOVEMENT_STYLES: Record<string, { label: string; tone: Tone }> = {
  opening: { label: "Opening", tone: "slate" },
  purchase: { label: "Purchase", tone: "green" },
  sale: { label: "Sale", tone: "blue" },
  transfer_in: { label: "Transfer in", tone: "violet" },
  transfer_out: { label: "Transfer out", tone: "amber" },
  adjustment: { label: "Adjustment", tone: "red" },
  service: { label: "Repair parts", tone: "brand" },
  return: { label: "Customer return", tone: "violet" },
};

/** Service job statuses get their own map: "received" means booked in here, not goods received. */
export const SERVICE_STATUS_STYLES: Record<string, { label: string; tone: Tone }> = {
  received: { label: "Received", tone: "slate" },
  in_progress: { label: "In repair", tone: "blue" },
  ready: { label: "Ready for pickup", tone: "violet" },
  delivered: { label: "Delivered", tone: "green" },
  cancelled: { label: "Cancelled", tone: "red" },
};

export const ACCESSORIES: { value: string; label: string }[] = [
  { value: "phone", label: "Phone" },
  { value: "sim", label: "SIM" },
  { value: "memory_card", label: "Memory card" },
  { value: "charger", label: "Charger" },
  { value: "box", label: "Box" },
  { value: "other", label: "Other" },
];

export const PAYMENT_METHODS: { value: PaymentMethod; label: string; hint?: string }[] = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card", hint: "Last 4 digits or slip no." },
  { value: "mobile_banking", label: "Mobile banking", hint: "bKash / Nagad / Rocket transaction ID" },
  { value: "bank_transfer", label: "Bank transfer", hint: "Transfer reference" },
  { value: "cheque", label: "Cheque", hint: "Cheque no." },
  { value: "other", label: "Other", hint: "Note" },
];

export function paymentMethodLabel(method: string): string {
  return PAYMENT_METHODS.find((option) => option.value === method)?.label ?? method;
}

/** Delivery is never returned, so a sale whose goods all came back counts as returned. */
export function returnLabel(order: { total: number; delivery_charge: number; returned_total: number }): string {
  return order.returned_total >= order.total - order.delivery_charge - 0.005 ? "Returned" : "Part returned";
}

/** What the customer pays for one: the selling price with its tax, as on the label. */
export function priceWithTax(product: { sell_price: number; tax_rate: number }): number {
  return Math.round(product.sell_price * (1 + product.tax_rate / 100) * 100) / 100;
}

export const ADJUSTMENT_REASONS: { value: string; label: string }[] = [
  { value: "count", label: "Stock count" },
  { value: "damage", label: "Damaged" },
  { value: "loss", label: "Lost / stolen" },
  { value: "expired", label: "Expired" },
  { value: "found", label: "Found" },
  { value: "other", label: "Other" },
];

export const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  company_admin: "Company Admin",
  branch_manager: "Branch Manager",
  staff: "Staff",
};

export type Tone = "slate" | "blue" | "green" | "amber" | "red" | "violet" | "brand";
