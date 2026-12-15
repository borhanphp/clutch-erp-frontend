import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Step {
  key: string;
  label: string;
  caption?: string | null;
}

interface StatusStepperProps {
  steps: Step[];
  /** Index of the current step (completed steps are those before it, or all when `complete`). */
  current: number;
  complete?: boolean;
  cancelled?: boolean;
}

/** Horizontal progress through a document lifecycle. */
export function StatusStepper({ steps, current, complete, cancelled }: StatusStepperProps) {
  return (
    <ol className="flex w-full items-start">
      {steps.map((step, index) => {
        const done = complete || index < current;
        const active = !complete && index === current;
        const failed = cancelled && index === current;
        return (
          <li key={step.key} className="relative flex flex-1 flex-col items-center text-center">
            {index > 0 && (
              <span
                className={cn("absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2", done || active ? "bg-brand" : "bg-line")}
                aria-hidden
              />
            )}
            <span
              className={cn(
                "relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold transition",
                failed
                  ? "border-red-500 bg-red-500 text-white"
                  : done
                    ? "border-transparent bg-brand text-on-brand"
                    : active
                      ? "border-brand bg-surface text-brand ring-4 ring-brand/15"
                      : "border-line bg-surface text-muted",
              )}
            >
              {failed ? <X className="h-4 w-4" /> : done ? <Check className="h-4 w-4" /> : index + 1}
            </span>
            <span className={cn("mt-2 text-xs font-semibold", failed ? "text-red-600 dark:text-red-400" : done || active ? "text-ink" : "text-muted")}>
              {failed ? "Cancelled" : step.label}
            </span>
            {step.caption && <span className="mt-0.5 text-[11px] text-muted">{step.caption}</span>}
          </li>
        );
      })}
    </ol>
  );
}
