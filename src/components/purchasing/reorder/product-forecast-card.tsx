"use client";

import { useState } from "react";
import { LineChart } from "lucide-react";
import { http } from "@/lib/api";
import { useScopedQuery } from "@/lib/hooks";
import type { ProductForecast, ReorderSettings } from "@/lib/types";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Skeleton, Tabs } from "@/components/ui/misc";
import { ForecastPanel } from "./forecast-panel";

/** Demand forecast and reorder reasoning for a product, one branch at a time. */
export function ProductForecastCard({ productId }: { productId: number | string }) {
  const forecast = useScopedQuery(["reorder", "product", Number(productId)], () => http.get<ProductForecast[]>(`reorder/products/${productId}`));
  const settings = useScopedQuery(["reorder", "settings"], () => http.get<ReorderSettings>("reorder/settings"));
  const [branchId, setBranchId] = useState<string | null>(null);

  const lines = forecast.data ?? [];
  const line = lines.find((l) => String(l.branch_id) === branchId) ?? lines[0];

  return (
    <Card>
      <CardHeader
        title="Demand forecast"
        description="Next 30 days, and what to order to avoid running out"
        icon={<LineChart className="h-[18px] w-[18px]" />}
      />
      <CardBody>
        {forecast.isLoading || settings.isLoading ? (
          <Skeleton className="h-72 w-full rounded-xl" />
        ) : !line || !settings.data ? (
          <p className="py-8 text-center text-sm text-muted">No stock or sales recorded for this product in the selected branches yet.</p>
        ) : (
          <div className="space-y-4">
            {lines.length > 1 && (
              <Tabs
                value={String(line.branch_id)}
                onChange={setBranchId}
                tabs={lines.map((l) => ({ value: String(l.branch_id), label: l.branch_name }))}
                className="w-full sm:w-fit"
              />
            )}
            <ForecastPanel line={line} serviceLevel={settings.data.reorder_service_level} coverDays={settings.data.reorder_cover_days} />
          </div>
        )}
      </CardBody>
    </Card>
  );
}
