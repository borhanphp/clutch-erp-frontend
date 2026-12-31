"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { http } from "@/lib/api";
import { useScopedQuery } from "@/lib/hooks";
import type { ServiceJob } from "@/lib/types";
import { ButtonLink } from "@/components/ui/button";
import { ServiceStatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { DocumentSkeleton, ErrorBanner } from "@/components/documents/parts";
import { ServiceJobForm } from "@/components/service/service-job-form";

export default function EditServiceJobPage() {
  return (
    <Suspense fallback={<DocumentSkeleton />}>
      <EditServiceJob />
    </Suspense>
  );
}

function EditServiceJob() {
  const id = useSearchParams().get("id") ?? "";
  const { data, error, isLoading } = useScopedQuery(["service-jobs", "detail", id], () => http.get<ServiceJob>(`service-jobs/${id}`), {
    placeholderData: undefined,
  });

  if (isLoading) return <DocumentSkeleton />;
  if (error || !data) return <ErrorBanner message={error?.message ?? "Service job not found."} />;

  return (
    <div>
      <PageHeader
        title={`Update ${data.number}`}
        meta={<ServiceStatusBadge status={data.status} />}
        description="Record the work done, parts used and the service charge."
        breadcrumbs={[
          { label: "Service" },
          { label: "Service jobs", href: "/service/jobs" },
          { label: data.number, href: `/service/jobs/view?id=${data.id}` },
          { label: "Update" },
        ]}
      />
      {["received", "in_progress"].includes(data.status) ? (
        <ServiceJobForm key={data.id} job={data} />
      ) : (
        <Card>
          <EmptyState
            icon={<Lock className="h-6 w-6" />}
            title="This job can no longer be changed"
            description={data.status === "ready" ? "Go back to the job and choose Reopen to correct it." : "Jobs are locked once they are delivered or cancelled."}
            action={
              <ButtonLink href={`/service/jobs/view?id=${data.id}`} variant="secondary">
                Back to job
              </ButtonLink>
            }
          />
        </Card>
      )}
    </div>
  );
}
