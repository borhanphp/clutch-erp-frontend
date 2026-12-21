"use client";

import { forwardRef, useState } from "react";
import { Loader2, ScanBarcode } from "lucide-react";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";

interface ScanFieldProps {
  /** Called with the scanned or typed code when Enter is pressed. */
  onScan: (code: string) => Promise<unknown> | void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}

/**
 * A box to scan into (or type a code and press Enter). Clears itself after each code so the
 * next scan starts fresh.
 */
export const ScanField = forwardRef<HTMLInputElement, ScanFieldProps>(function ScanField({ onScan, placeholder = "Scan a barcode…", className, autoFocus }, ref) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <form
      className={cn("min-w-0", className)}
      onSubmit={async (event) => {
        event.preventDefault();
        const code = value.trim();
        if (!code || busy) return;
        setValue("");
        setBusy(true);
        try {
          await onScan(code);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Input
        ref={ref}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        autoComplete="off"
        spellCheck={false}
        className="font-mono"
        leading={busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanBarcode className="h-4 w-4" />}
      />
    </form>
  );
});
