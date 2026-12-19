"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, LogOut, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/lib/hooks";
import { useSession } from "@/providers/session-provider";
import { Avatar } from "@/components/ui/misc";
import { LogoMark } from "./logo";
import { NAV } from "./nav";

const OPEN_SECTIONS_KEY = "clutch.nav.sections";

/** Sections the user has explicitly opened (true) or closed (false). Unset sections follow the active route. */
function readSectionState(): Record<string, boolean> {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(OPEN_SECTIONS_KEY) ?? "{}",
    );
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, boolean>)
      : {};
  } catch {
    return {};
  }
}

const isActive = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const permissions = usePermissions();
  const { user, organization, logout } = useSession();
  const [sections, setSections] = useState(readSectionState);

  const toggle = (title: string, open: boolean) => {
    setSections((current) => {
      const next = { ...current, [title]: !open };
      localStorage.setItem(OPEN_SECTIONS_KEY, JSON.stringify(next));
      return next;
    });
  };

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-sidebar text-stone-300">
      <div className="relative flex items-center gap-3 px-5 pt-6 pb-5">
        <LogoMark src={organization.logo_url} />
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold tracking-tight text-white">
            {organization.name}
          </p>
          <p className="text-[11px] font-medium tracking-wide text-stone-400 uppercase">
            Inventory Cloud
          </p>
        </div>
      </div>

      <nav className="relative flex-1 space-y-1 overflow-y-auto px-3 pb-6">
        {NAV.map((section) => {
          const items = section.items.filter(
            (item) => !item.permission || permissions[item.permission],
          );
          if (items.length === 0) return null;

          const containsActive = items.some((item) =>
            isActive(pathname, item.href),
          );
          const open = sections[section.title] ?? containsActive;
          const panelId = `nav-section-${section.title.toLowerCase()}`;

          return (
            <div key={section.title}>
              <button
                type="button"
                onClick={() => toggle(section.title, open)}
                aria-expanded={open}
                aria-controls={panelId}
                className={cn(
                  "group flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[10.5px] font-bold tracking-[0.12em] uppercase transition",
                  "focus-visible:ring-2 focus-visible:ring-[var(--sidebar-accent)]/50 focus-visible:outline-none",
                  open
                    ? "text-stone-300"
                    : "text-stone-500 hover:text-stone-300",
                )}
              >
                <span className="flex-1 text-left">{section.title}</span>
                {!open && containsActive && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[var(--sidebar-accent)]"
                    aria-hidden
                  />
                )}
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    open ? "rotate-0" : "-rotate-90",
                  )}
                  aria-hidden
                />
              </button>

              <div
                id={panelId}
                inert={!open}
                className={cn(
                  "grid transition-[grid-template-rows] duration-200 ease-out",
                  open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                )}
              >
                {/* Padding lives inside the collapsing wrapper so a closed section is truly 0px tall. */}
                <div className="min-h-0 overflow-hidden">
                  <ul className="space-y-0.5 pb-2">
                    {items.map((item) => {
                      const active = isActive(pathname, item.href);
                      const Icon = item.icon;
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            onClick={onNavigate}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition",
                              active
                                ? "bg-white/[0.08] text-white"
                                : "text-stone-400 hover:bg-white/[0.04] hover:text-stone-100",
                            )}
                          >
                            {active && (
                              <span className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[var(--sidebar-accent)]" />
                            )}
                            <Icon
                              className={cn(
                                "h-[18px] w-[18px] transition",
                                active
                                  ? "text-[var(--sidebar-accent)]"
                                  : "text-stone-500 group-hover:text-stone-300",
                              )}
                            />
                            {item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </nav>

      <div className="relative border-t border-[var(--sidebar-line)] p-3">
        <div className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Avatar name={user.name} src={user.avatar_url} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {user.name}
            </p>
            <p className="truncate text-xs text-stone-400">{user.role_label}</p>
          </div>
          <Link
            href="/settings/profile"
            onClick={onNavigate}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-white/5 hover:text-white"
            aria-label="Profile settings"
          >
            <Settings2 className="h-4 w-4" />
          </Link>
          <button
            onClick={logout}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-white/5 hover:text-white"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
