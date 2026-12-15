"use client";

import { ShieldOff } from "lucide-react";
import type { Role } from "@/lib/types";
import type { Tone } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";

export function NoAccess({ what = "this area" }: { what?: string }) {
  return (
    <Card>
      <EmptyState
        icon={<ShieldOff className="h-6 w-6" />}
        title="You don't have access"
        description={`Your role doesn't allow you to manage ${what}. Ask an administrator if you need access.`}
      />
    </Card>
  );
}

export const CURRENCIES = ["AUD", "USD", "EUR", "GBP", "NZD", "CAD", "SGD", "INR", "BDT", "JPY", "AED", "ZAR"];

export const COMPANY_COLORS = ["#0f6e56", "#2f6aa8", "#0e7490", "#55702a", "#b7791f", "#c05621", "#a63d32", "#8e4a7a", "#5b4fa0", "#6b655c"];

export const ROLE_TONES: Record<Role, Tone> = {
  super_admin: "violet",
  company_admin: "brand",
  branch_manager: "blue",
  staff: "slate",
};

export const ROLE_RANK: Record<Role, number> = { super_admin: 4, company_admin: 3, branch_manager: 2, staff: 1 };

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  super_admin: "Full access to every company, branch and setting.",
  company_admin: "Manages assigned companies and all of their branches.",
  branch_manager: "Runs assigned branches: catalog, approvals, adjustments.",
  staff: "Day-to-day work in assigned branches: drafts, receiving, fulfilment.",
};

/** Form section heading used inside drawers and modals. */
export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-3 text-[11px] font-bold tracking-[0.1em] text-muted uppercase">{children}</h3>;
}
