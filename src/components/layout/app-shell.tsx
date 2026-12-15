"use client";

import { use, useEffect, type ReactNode } from "react";
import { browser } from "react-dom";
import { useTransientState } from "@/lib/hooks";
import { useStackedTableLabels } from "@/lib/stacked-tables";
import { SessionProvider } from "@/providers/session-provider";
import { CommandPalette } from "./command-palette";
import { Splash } from "./logo";
import { Sidebar } from "./sidebar";
import { TabBar } from "./tab-bar";
import { Topbar } from "./topbar";

/**
 * The authenticated application frame. Rendered only in the browser: the session
 * token and the selected company/branch live in localStorage.
 */
export function AppShell({ children }: { children: ReactNode }) {
  use(browser("The session token and workspace scope are stored in localStorage."));

  return (
    <SessionProvider fallback={<Splash />}>
      <Frame>{children}</Frame>
    </SessionProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useTransientState(false);
  const [paletteOpen, setPaletteOpen] = useTransientState(false);
  useStackedTableLabels();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setPaletteOpen]);

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden lg:bg-sidebar print:h-auto print:overflow-visible print:bg-transparent">
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block">
        <Sidebar />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="animate-fade-in absolute inset-0 bg-stone-950/60" onClick={() => setMenuOpen(false)} />
          <div className="animate-pop-in absolute inset-y-0 left-0 w-[min(300px,85vw)]">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Inset canvas: on desktop the page sits in a rounded panel framed by the sidebar colour, and scrolls inside it. */}
      <div className="lg:h-full lg:py-2 lg:pr-2 lg:pl-[264px] print:h-auto print:p-0">
        <div className="app-scroll bg-bg lg:h-full lg:overflow-y-auto lg:rounded-2xl lg:border lg:border-[var(--sidebar-line)] print:h-auto print:overflow-visible print:rounded-none print:border-0">
          <Topbar onOpenMenu={() => setMenuOpen(true)} onOpenPalette={() => setPaletteOpen(true)} />
          <main className="pb-tabbar px-4 pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:pt-8 print:p-0">
            {children}
          </main>
        </div>
      </div>

      <TabBar onOpenMenu={() => setMenuOpen(true)} />

      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
    </div>
  );
}
