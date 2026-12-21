"use client";

import Link from "next/link";
import { Bell, LogOut, Menu, Moon, Search, ShoppingBag, Sun, UserRound } from "lucide-react";
import { http } from "@/lib/api";
import { useScopedQuery } from "@/lib/hooks";
import type { Paginated, Product, SalesOrder, StockSummary } from "@/lib/types";
import { useTheme } from "@/providers/theme";
import { useSession } from "@/providers/session-provider";
import { Avatar, Dropdown, MenuItem } from "@/components/ui/misc";
import { ContextSwitcher } from "./context-switcher";

interface TopbarProps {
  onOpenMenu: () => void;
  onOpenPalette: () => void;
}

export function Topbar({ onOpenMenu, onOpenPalette }: TopbarProps) {
  const { theme, toggle } = useTheme();
  const { user, logout } = useSession();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-line/80 bg-bg/75 backdrop-blur-xl">
      <div className="flex h-14 items-center gap-1.5 pt-[env(safe-area-inset-top)] pr-2 pl-3 sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
        {/* Phones navigate from the bottom tab bar; small tablets keep the menu button up here too. */}
        <button onClick={onOpenMenu} className="hidden rounded-lg p-2 text-muted hover:bg-surface-3 hover:text-ink md:block lg:hidden" aria-label="Open navigation">
          <Menu className="h-5 w-5" />
        </button>

        <ContextSwitcher />

        <div className="flex-1" />

        <button
          onClick={onOpenPalette}
          className="hidden h-9.5 w-64 items-center gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-muted shadow-card transition hover:border-line-strong md:flex"
        >
          <Search className="h-4 w-4" />
          <span className="flex-1 text-left">Search anything…</span>
          <kbd className="rounded border border-line bg-surface-2 px-1.5 py-px text-[10px] font-semibold">Ctrl K</kbd>
        </button>
        <button onClick={onOpenPalette} className="rounded-lg p-2 text-muted hover:bg-surface-3 hover:text-ink md:hidden" aria-label="Search">
          <Search className="h-5 w-5" />
        </button>

        <button onClick={toggle} className="hidden rounded-lg p-2 text-muted transition hover:bg-surface-3 hover:text-ink sm:block" aria-label="Toggle theme">
          {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>

        <WebOrdersButton />

        <AlertsMenu />

        <Dropdown
          trigger={({ toggle: toggleMenu }) => (
            <button onClick={toggleMenu} className="rounded-full ring-2 ring-transparent transition hover:ring-brand/30" aria-label="Account menu">
              <Avatar name={user.name} src={user.avatar_url} size="sm" />
            </button>
          )}
        >
          {(close) => (
            <div className="w-56">
              <div className="border-b border-line px-3 py-2.5">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
              </div>
              <div className="p-1">
                <Link href="/settings/profile" onClick={close}>
                  <MenuItem icon={<UserRound />}>Profile & password</MenuItem>
                </Link>
                <div className="sm:hidden">
                  <MenuItem
                    icon={theme === "dark" ? <Sun /> : <Moon />}
                    onClick={() => {
                      toggle();
                      close();
                    }}
                  >
                    {theme === "dark" ? "Light theme" : "Dark theme"}
                  </MenuItem>
                </div>
                <MenuItem icon={<LogOut />} danger onClick={logout}>
                  Sign out
                </MenuItem>
              </div>
            </div>
          )}
        </Dropdown>
      </div>
    </header>
  );
}

type StockPage = Paginated<Product> & { summary: StockSummary };

/** Web shop orders waiting to be packed and shipped; hidden when there are none. */
function WebOrdersButton() {
  const { data } = useScopedQuery(
    ["sales-orders", "web-waiting"],
    () => http.get<Paginated<SalesOrder>>("sales-orders", { channel: "online", status: "confirmed", per_page: 1 }),
    { staleTime: 30_000, refetchInterval: 60_000 },
  );
  const waiting = data?.total ?? 0;
  if (waiting === 0) return null;

  return (
    <Link
      href="/sales/orders?channel=online&status=confirmed"
      className="relative rounded-lg p-2 text-muted transition hover:bg-surface-3 hover:text-ink"
      aria-label={`${waiting} web order${waiting === 1 ? "" : "s"} to ship`}
      title="Web orders to ship"
    >
      <ShoppingBag className="h-[18px] w-[18px]" />
      <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white ring-2 ring-bg">
        {waiting > 99 ? "99+" : waiting}
      </span>
    </Link>
  );
}

function AlertsMenu() {
  const { data } = useScopedQuery(["stock", "alerts"], () => http.get<StockPage>("stock", { stock: "low", per_page: 5, sort: "on_hand" }), {
    staleTime: 60_000,
  });
  const alerts = (data?.summary.low_stock ?? 0) + (data?.summary.out_of_stock ?? 0);

  return (
    <Dropdown
      trigger={({ toggle }) => (
        <button onClick={toggle} className="relative rounded-lg p-2 text-muted transition hover:bg-surface-3 hover:text-ink" aria-label="Stock alerts">
          <Bell className="h-[18px] w-[18px]" />
          {alerts > 0 && (
            <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-bg">
              {alerts > 99 ? "99+" : alerts}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <div className="w-80">
          <div className="flex items-center justify-between border-b border-line px-3 py-2.5">
            <p className="text-sm font-semibold">Stock alerts</p>
            <span className="text-xs text-muted">
              {data?.summary.low_stock ?? 0} low · {data?.summary.out_of_stock ?? 0} out
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto p-1">
            {data?.data.length ? (
              data.data.map((product) => (
                <Link
                  key={product.id}
                  href={`/catalog/products/${product.id}`}
                  onClick={close}
                  className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 hover:bg-surface-3"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{product.name}</span>
                    <span className="block font-mono text-[11px] text-muted">{product.sku}</span>
                  </span>
                  <span className="text-right text-xs">
                    <span className="block font-semibold text-amber-600">{product.on_hand} left</span>
                    <span className="text-muted">min {product.reorder_level}</span>
                  </span>
                </Link>
              ))
            ) : (
              <p className="px-3 py-6 text-center text-sm text-muted">All stock levels are healthy.</p>
            )}
          </div>
          <Link href="/purchasing/planner" onClick={close} className="block border-t border-line px-3 py-2.5 text-center text-sm font-semibold text-brand hover:bg-surface-2">
            Open reorder planner
          </Link>
        </div>
      )}
    </Dropdown>
  );
}
