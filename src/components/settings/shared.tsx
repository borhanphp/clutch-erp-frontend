"use client";

import { useRef, type ReactNode } from "react";
import { ShieldOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { http } from "@/lib/api";
import { useApiMutation } from "@/lib/hooks";
import type { Role } from "@/lib/types";
import type { Tone } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/**
 * A button that opens the file chooser for one logo or profile picture.
 * Checks type and size first, so a wrong file is caught before it uploads.
 */
export function ImageFileButton({
  children,
  onFile,
  icon,
  loading,
  disabled,
}: {
  children: ReactNode;
  onFile: (file: File) => void;
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);

  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error("Use a JPG, PNG or WebP image.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error("The image must be 2 MB or smaller.");
      return;
    }
    onFile(file);
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={(event) => {
          pick(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <Button size="sm" variant="secondary" icon={icon} loading={loading} disabled={disabled} onClick={() => input.current?.click()}>
        {children}
      </Button>
    </>
  );
}

/**
 * Upload / change / remove buttons for one image that saves straight away
 * (a profile picture or the organization logo).
 */
export function ImageActions<T>({
  path,
  field,
  hasImage,
  addLabel,
  changeLabel,
  icon,
  saved,
  onSaved,
}: {
  /** Endpoint that takes a POST with the file and a DELETE to remove it. */
  path: string;
  field: string;
  hasImage: boolean;
  addLabel: string;
  changeLabel: string;
  icon?: ReactNode;
  /** Toast nouns, e.g. "Profile picture". */
  saved: string;
  onSaved: (result: T) => void;
}) {
  const upload = useApiMutation(
    (file: File) => {
      const form = new FormData();
      form.append(field, file);
      return http.upload<T>(path, form);
    },
    { success: `${saved} updated`, onSuccess: onSaved },
  );
  const remove = useApiMutation(() => http.delete<T>(path), { success: `${saved} removed`, onSuccess: onSaved });
  const busy = upload.isPending || remove.isPending;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ImageFileButton icon={icon} loading={upload.isPending} disabled={busy} onFile={(file) => upload.mutate(file)}>
        {hasImage ? changeLabel : addLabel}
      </ImageFileButton>
      {hasImage && (
        <Button size="sm" variant="ghost" icon={<Trash2 className="h-4 w-4" />} loading={remove.isPending} disabled={busy} onClick={() => remove.mutate()}>
          Remove
        </Button>
      )}
    </div>
  );
}
