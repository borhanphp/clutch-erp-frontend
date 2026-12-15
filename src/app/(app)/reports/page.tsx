"use client";

import { useState } from "react";
import { useSession } from "@/providers/session-provider";
import { PageHeader, Tabs } from "@/components/ui/misc";
import { ValuationReport } from "@/components/reports/valuation-report";
import { ReorderReport } from "@/components/reports/reorder-report";
import { SalesReport } from "@/components/reports/sales-report";
import { StockFlowReport } from "@/components/reports/stock-flow-report";
import { ServiceReport } from "@/components/reports/service-report";

type ReportTab = "valuation" | "reorder" | "sales" | "flow" | "service";

export default function ReportsPage() {
  const { company, branch } = useSession();
  const [tab, setTab] = useState<ReportTab>("valuation");

  return (
    <div>
      <PageHeader
        title="Reports"
        description={`Insights for ${company.name} · ${branch?.name ?? "all branches"}`}
        breadcrumbs={[{ label: "Overview", href: "/dashboard" }, { label: "Reports" }]}
      />
      <Tabs
        value={tab}
        onChange={setTab}
        className="mb-6 w-fit"
        tabs={[
          { value: "valuation", label: "Valuation" },
          { value: "reorder", label: "Reorder" },
          { value: "sales", label: "Sales performance" },
          { value: "flow", label: "Stock flow" },
          { value: "service", label: "Service jobs" },
        ]}
      />
      {tab === "valuation" && <ValuationReport />}
      {tab === "reorder" && <ReorderReport />}
      {tab === "sales" && <SalesReport />}
      {tab === "flow" && <StockFlowReport />}
      {tab === "service" && <ServiceReport />}
    </div>
  );
}
