"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { http } from "@/lib/api";
import { date } from "@/lib/format";
import { useBarcodeScanner } from "@/lib/hooks";
import type { ServiceJob } from "@/lib/types";
import { useSession } from "@/providers/session-provider";

const REASONS: Record<string, string> = {
  received: "has not been repaired yet.",
  in_progress: "is still in repair.",
  cancelled: "was cancelled.",
};

/**
 * Look up a scanned job slip, device tag or IMEI and open the job. A job that is ready opens
 * straight into "Deliver & take payment"; any other status says why it cannot go out yet.
 *
 * The job just fetched is put in the cache first, so the page shows its current status even if
 * it was marked ready on another computer a moment ago.
 */
export function useOpenScannedJob() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { scope } = useSession();

  return async (code: string): Promise<boolean> => {
    let job: ServiceJob;
    try {
      job = await http.get<ServiceJob>("service-jobs/scan", { code: code.trim() });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `No service job matches ${code}.`);
      return false;
    }

    queryClient.setQueryData(["scoped", ...scope, "service-jobs", "detail", String(job.id)], job);

    const who = `${job.number} · ${job.customer_name}`;
    if (job.status === "ready") {
      toast.success(`${who} is ready — confirm the payment to deliver.`);
      router.push(`/service/jobs/view?id=${job.id}&action=deliver`);
    } else if (job.status === "delivered") {
      toast.info(`${who} was already delivered on ${date(job.delivered_at)}.`);
      router.push(`/service/jobs/view?id=${job.id}`);
    } else {
      toast.warning(`${who} ${REASONS[job.status] ?? ""}`);
      router.push(`/service/jobs/view?id=${job.id}`);
    }
    return true;
  };
}

/** Open whichever job a handheld scanner reads while this page is showing. */
export function useServiceJobScanner(enabled = true) {
  const openScannedJob = useOpenScannedJob();
  useBarcodeScanner((code) => void openScannedJob(code), { enabled });
}
