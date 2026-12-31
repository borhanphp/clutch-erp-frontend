"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { Package, Plus, Search } from "lucide-react";
import { http } from "@/lib/api";
import { qty, money } from "@/lib/format";
import { useDebounced, useScopedQuery } from "@/lib/hooks";
import { cn, priceWithTax } from "@/lib/utils";
import { toast } from "sonner";

export interface LookupProduct {
  id: number;
  sku: string;
  barcode?: string | null;
  name: string;
  cost_price: number;
  sell_price: number;
  tax_rate: number;
  unit_id: number | null;
  allow_negative_stock: boolean;
  on_hand: number;
  unit?: { id: number; short_name: string } | null;
}

interface ProductPickerProps {
  onSelect: (product: LookupProduct) => void;
  /** Show availability at this branch (otherwise across the current scope). */
  branchId?: number | null;
  excludeIds?: number[];
  /** Which price to show next to each result. */
  priceField?: "cost_price" | "sell_price" | "with_tax";
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  /** Offered each scanned or typed code first; return true when it was something else (e.g. a job slip) and has been dealt with. */
  onCode?: (code: string) => boolean;
}

/** Searchable product combobox used when adding lines to documents. */
export function ProductPicker({
  onSelect,
  branchId,
  excludeIds = [],
  priceField = "sell_price",
  placeholder = "Search products by name, SKU or barcode…",
  disabled,
  autoFocus,
  inputRef,
  onCode,
}: ProductPickerProps) {
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const search = useDebounced(term, 200);

  const { data, isFetching } = useScopedQuery(
    ["products", "lookup", search, branchId ?? "scope"],
    () => http.get<LookupProduct[]>("products/lookup", { search, branch_id: branchId ?? undefined }),
    { enabled: open, staleTime: 15_000 },
  );

  const results = (data ?? []).filter((p) => !excludeIds.includes(p.id));

  useEffect(() => {
    if (!open) return;
    const onClick = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const pick = (product: LookupProduct) => {
    onSelect(product);
    setActive(0);
    // Close the list so the lines just added stay in view; typing opens it again.
    setOpen(false);
  };

  const choose = (product: LookupProduct | undefined) => {
    if (!product) return;
    pick(product);
    setTerm("");
  };

  // A scanner types the whole code and presses Enter before the search has run, so Enter on
  // fresh text looks the code up exactly (barcode, then SKU) instead of taking a search hit.
  // The box is cleared straight away so the next scan can start while this one is looked up.
  const chooseOrScan = async () => {
    const code = term.trim();
    if (!code) return;
    if (search === term && results[active]) {
      choose(results[active]);
      return;
    }
    setTerm("");
    if (onCode?.(code)) return;
    try {
      pick(await http.get<LookupProduct>("products/scan", { code, branch_id: branchId ?? undefined }));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `No product matches ${code}.`);
    }
  };

  return (
    <div ref={ref} className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        ref={inputRef}
        value={term}
        disabled={disabled}
        autoFocus={autoFocus}
        autoComplete="off"
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setTerm(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            setOpen(true);
            e.preventDefault();
            setActive((i) => Math.min(results.length - 1, i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            void chooseOrScan();
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        className="h-10.5 w-full rounded-xl border border-dashed border-line-strong bg-surface-2 pr-3 pl-9 text-sm transition placeholder:text-muted hover:border-brand/50 focus:border-solid focus:border-brand focus:bg-surface focus:ring-4 focus:ring-[var(--ring)] focus:outline-none"
      />
      {open && (
        <div className="animate-pop-in absolute z-30 mt-2 max-h-80 w-full overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-pop">
          {results.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted">{isFetching ? "Searching…" : "No matching products"}</p>}
          {results.map((product, index) => {
            const low = product.on_hand <= 0;
            return (
              <button
                key={product.id}
                type="button"
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(product)}
                className={cn("flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left", index === active && "bg-brand/[0.07]")}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-muted">
                  <Package className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{product.name}</span>
                  <span className="block font-mono text-[11px] text-muted">{product.sku}</span>
                </span>
                <span className="text-right text-xs">
                  <span className="block font-semibold">{money(priceField === "with_tax" ? priceWithTax(product) : product[priceField])}</span>
                  <span className={cn("block", low ? "text-red-500" : "text-muted")}>{qty(product.on_hand, product.unit?.short_name)} on hand</span>
                </span>
                {index === active && <Plus className="h-4 w-4 text-brand" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
