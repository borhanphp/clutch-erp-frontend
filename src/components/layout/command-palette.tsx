"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, ClipboardList, CornerDownLeft, Package, Plus, Search, ShoppingCart, type LucideIcon } from "lucide-react";
import { http } from "@/lib/api";
import { useDebounced, usePermissions } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useSession } from "@/providers/session-provider";
import type { Product } from "@/lib/types";
import { NAV } from "./nav";

interface Command {
  id: string;
  label: string;
  group: string;
  icon: LucideIcon;
  hint?: string;
  href: string;
  keywords?: string;
}

const ACTIONS: Command[] = [
  { id: "new-po", label: "New purchase order", group: "Actions", icon: ClipboardList, href: "/purchasing/orders/new", keywords: "create buy" },
  { id: "new-so", label: "New sales order", group: "Actions", icon: ShoppingCart, href: "/sales/orders/new", keywords: "create sell" },
  { id: "new-tr", label: "New stock transfer", group: "Actions", icon: ArrowLeftRight, href: "/inventory/transfers/new", keywords: "create move" },
  { id: "new-product", label: "Add product", group: "Actions", icon: Plus, href: "/catalog/products/new", keywords: "create item" },
];

/** Mounted only while open, so every opening starts with a fresh query. */
export function CommandPalette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const permissions = usePermissions();
  const { scope } = useSession();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounced = useDebounced(query, 200);

  const products = useQuery({
    queryKey: ["scoped", ...scope, "palette-products", debounced],
    queryFn: () => http.get<Product[]>("products/lookup", { search: debounced }),
    enabled: debounced.trim().length >= 2,
  });

  const commands = useMemo(() => {
    const pages: Command[] = NAV.flatMap((section) =>
      section.items
        .filter((item) => !item.permission || permissions[item.permission])
        .map((item) => ({ id: item.href, label: item.label, group: "Pages", icon: item.icon, href: item.href, keywords: `${section.title} ${item.keywords ?? ""}` })),
    );
    const term = query.trim().toLowerCase();
    const matches = (c: Command) => !term || `${c.label} ${c.keywords ?? ""}`.toLowerCase().includes(term);
    const productCommands: Command[] = (products.data ?? []).slice(0, 6).map((p) => ({
      id: `product-${p.id}`,
      label: p.name,
      hint: p.sku,
      group: "Products",
      icon: Package,
      href: `/catalog/products/${p.id}`,
    }));
    return [...ACTIONS.filter(matches), ...pages.filter(matches), ...productCommands];
  }, [query, permissions, products.data]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const run = (command: Command | undefined) => {
    if (!command) return;
    onClose();
    router.push(command.href);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActive((i) => Math.min(commands.length - 1, i + 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      run(commands[active]);
    } else if (event.key === "Escape") {
      onClose();
    }
  };

  let lastGroup = "";

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh]">
      <div className="animate-fade-in absolute inset-0 bg-stone-950/50 backdrop-blur-sm" onClick={onClose} />
      <div className="animate-pop-in relative w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-pop">
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 text-muted" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search pages, actions or products…"
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
          />
          <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-muted">ESC</kbd>
        </div>
        <div className="max-h-[52vh] overflow-y-auto p-2">
          {commands.length === 0 && <p className="px-3 py-10 text-center text-sm text-muted">{products.isFetching ? "Searching…" : "No results"}</p>}
          {commands.map((command, index) => {
            const header = command.group !== lastGroup ? command.group : null;
            lastGroup = command.group;
            const Icon = command.icon;
            return (
              <div key={command.id}>
                {header && <p className="px-3 pt-3 pb-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">{header}</p>}
                <button
                  onMouseEnter={() => setActive(index)}
                  onClick={() => run(command)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm",
                    index === active ? "bg-brand/10 text-ink" : "text-ink-2",
                  )}
                >
                  <span className={cn("flex h-7 w-7 items-center justify-center rounded-md", index === active ? "bg-brand text-on-brand" : "bg-surface-3 text-muted")}>
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex-1 truncate font-medium">{command.label}</span>
                  {command.hint && <span className="font-mono text-xs text-muted">{command.hint}</span>}
                  {index === active && <CornerDownLeft className="h-3.5 w-3.5 text-muted" />}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
