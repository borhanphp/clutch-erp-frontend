"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronRight, LogOut, Settings2 } from "lucide-react";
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
    const parsed: unknown = JSON.parse(localStorage.getItem(OPEN_SECTIONS_KEY) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Shared look of a top-level row: a page link or a group toggle. */
const ROW =
  "group flex h-9 items-center gap-3 rounded-lg px-2.5 text-[13.5px] font-medium transition focus-visible:ring-2 focus-visible:ring-(--sidebar-accent)/50 focus-visible:outline-none";
const ICON = "h-[18px] w-[18px] shrink-0 transition";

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
      {/* Organization identity: logo, name and the tagline set in Administration → Organization. */}
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className="mx-3 mt-3 flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-white/4 focus-visible:ring-2 focus-visible:ring-(--sidebar-accent)/50 focus-visible:outline-none"
      >
        <LogoMark src={organization.logo_url} className="h-10 w-10 rounded-xl ring-1 ring-white/10" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] leading-5 font-semibold tracking-tight text-white">{organization.name}</p>
          {organization.tagline && <p className="truncate text-[12px] leading-4 text-stone-400">{organization.tagline}</p>}
        </div>
      </Link>

      <div className="mx-5 mt-3 h-px bg-(--sidebar-line)" aria-hidden />

      <nav aria-label="Main" className="relative flex-1 space-y-1 overflow-y-auto px-3 pt-3 pb-6 scrollbar-thin">
        {NAV.map((section) => {
          const items = section.items.filter((item) => !item.permission || permissions[item.permission]);
          if (items.length === 0) return null;

          // Top-level pages, and groups that hold a single page, are plain links: nothing to expand.
          if (section.flat || items.length === 1) {
            return (
              <ul key={section.title} className={cn("space-y-1", section.flat && "pb-2")}>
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
                          ROW,
                          active ? "bg-white/9 text-white shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]" : "text-stone-300 hover:bg-white/5 hover:text-white",
                        )}
                      >
                        <Icon
                          className={cn(ICON, active ? "text-(--sidebar-accent)" : "text-stone-400 group-hover:text-stone-200")}
                          strokeWidth={active ? 2.1 : 1.8}
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            );
          }

          const containsActive = items.some((item) => isActive(pathname, item.href));
          const open = sections[section.title] ?? containsActive;
          const panelId = `nav-section-${section.title.toLowerCase()}`;
          const SectionIcon = section.icon;

          return (
            <div key={section.title}>
              <button
                type="button"
                onClick={() => toggle(section.title, open)}
                aria-expanded={open}
                aria-controls={panelId}
                className={cn(ROW, "w-full", containsActive ? "text-white" : "text-stone-300 hover:bg-white/5 hover:text-white")}
              >
                <SectionIcon
                  className={cn(ICON, containsActive ? "text-(--sidebar-accent)" : "text-stone-400 group-hover:text-stone-200")}
                  strokeWidth={containsActive ? 2.1 : 1.8}
                  aria-hidden
                />
                <span className="flex-1 truncate text-left">{section.title}</span>
                <ChevronRight
                  className={cn("h-4 w-4 shrink-0 text-stone-500 transition-transform duration-200 group-hover:text-stone-300", open && "rotate-90")}
                  aria-hidden
                />
              </button>

              <div
                id={panelId}
                inert={!open}
                className={cn("grid transition-[grid-template-rows] duration-200 ease-out", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}
              >
                {/* Padding lives inside the collapsing wrapper so a closed section is truly 0px tall. */}
                <div className="min-h-0 overflow-hidden">
                  <ul className="mt-0.5 mb-1.5 ml-[19px] space-y-px border-l border-white/10 pl-2">
                    {items.map((item) => {
                      const active = isActive(pathname, item.href);
                      return (
                        <li key={item.href} className="relative">
                          {active && <span className="absolute top-1.5 bottom-1.5 -left-[9px] w-0.5 rounded-full bg-(--sidebar-accent)" aria-hidden />}
                          <Link
                            href={item.href}
                            onClick={onNavigate}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "flex h-8 items-center rounded-md px-2.5 text-[13px] transition",
                              "focus-visible:ring-2 focus-visible:ring-(--sidebar-accent)/50 focus-visible:outline-none",
                              active ? "bg-white/9 font-medium text-white" : "text-stone-400 hover:bg-white/5 hover:text-stone-100",
                            )}
                          >
                            <span className="truncate">{item.label}</span>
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

      {/* Signed-in user. */}
      <div className="p-3">
        <div className="flex items-center gap-3 rounded-xl border border-(--sidebar-line) bg-white/3 p-2">
          <Avatar name={user.name} src={user.avatar_url} className="ring-2 ring-white/10" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] leading-5 font-semibold text-white">{user.name}</p>
            <p className="truncate text-[11.5px] leading-4 text-stone-400">{user.role_label}</p>
          </div>
          <div className="flex shrink-0 items-center">
            <Link
              href="/settings/profile"
              onClick={onNavigate}
              title="Profile settings"
              aria-label="Profile settings"
              className="rounded-lg p-2 text-stone-400 transition hover:bg-white/6 hover:text-white"
            >
              <Settings2 className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-lg p-2 text-stone-400 transition hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
