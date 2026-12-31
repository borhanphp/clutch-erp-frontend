"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { useSession } from "@/providers/session-provider";

/**
 * A query scoped to the active company/branch. The scope is part of the key, so
 * switching company or branch refetches automatically and never mixes data.
 */
export function useScopedQuery<T>(
  key: QueryKey,
  queryFn: () => Promise<T>,
  options: Omit<UseQueryOptions<T, Error, T, QueryKey>, "queryKey" | "queryFn"> = {},
) {
  const { scope } = useSession();
  return useQuery<T, Error, T, QueryKey>({
    queryKey: ["scoped", ...scope, ...key],
    queryFn,
    placeholderData: keepPreviousData,
    ...options,
  });
}

interface MutationOptions<TVars, TResult> {
  /** Query key prefixes (without scope) to invalidate on success, e.g. [["products"], ["stock"]]. */
  invalidate?: QueryKey[];
  success?: string | ((result: TResult, variables: TVars) => string);
  onSuccess?: (result: TResult, variables: TVars) => void;
}

/**
 * Mutation with toast feedback that invalidates scoped queries on success.
 * Validation errors stay available on `error` for inline display.
 */
export function useApiMutation<TVars, TResult = unknown>(
  mutationFn: (variables: TVars) => Promise<TResult>,
  options: MutationOptions<TVars, TResult> = {},
) {
  const queryClient = useQueryClient();

  return useMutation<TResult, ApiError, TVars>({
    mutationFn,
    onSuccess: async (result, variables) => {
      await Promise.all(
        (options.invalidate ?? []).map((key) =>
          queryClient.invalidateQueries({
            predicate: (query) => {
              const qk = query.queryKey;
              const tail = qk[0] === "scoped" ? qk.slice(3) : qk;
              return key.every((part, index) => tail[index] === part);
            },
          }),
        ),
      );
      if (options.success) {
        toast.success(typeof options.success === "function" ? options.success(result, variables) : options.success);
      }
      options.onSuccess?.(result, variables);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
}

/** Debounce a fast-changing value such as a search box. */
export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/**
 * State that resets when the route is hidden by Activity, for transient UI such as
 * dialogs, drawers and menus that should not reappear open when navigating back.
 */
export function useTransientState<T>(initial: T) {
  const [value, setValue] = useState<T>(initial);
  useLayoutEffect(() => () => setValue(initial), [initial]);
  return [value, setValue] as const;
}

export function usePermissions() {
  const { user } = useSession();
  return {
    manageOrganization: user.permissions.manage_organization,
    manageCompanies: user.permissions.manage_companies,
    manageInventory: user.permissions.manage_inventory,
  };
}

/**
 * Listen for a handheld barcode scanner. Scanners "type" the code very fast and press Enter,
 * so a burst of keys a few milliseconds apart that ends in Enter is a scan; people typing
 * are far slower. Keys typed into a form field are left to that field.
 */
export function useBarcodeScanner(onScan: (code: string) => void, { enabled = true, minLength = 3 }: { enabled?: boolean; minLength?: number } = {}) {
  const latest = useRef(onScan);
  useLayoutEffect(() => {
    latest.current = onScan;
  });

  useEffect(() => {
    if (!enabled) return;
    let buffer = "";
    let lastKeyAt = 0;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      const now = performance.now();
      if (now - lastKeyAt > 60) buffer = "";
      lastKeyAt = now;

      if (event.key === "Enter") {
        if (buffer.length >= minLength) {
          event.preventDefault();
          latest.current(buffer);
        }
        buffer = "";
      } else if (event.key.length === 1) {
        buffer += event.key;
      }
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [enabled, minLength]);
}

/**
 * Print one or more layouts, one print dialog after another. Each request prints once:
 * with cacheComponents a page is kept (state and all) when you navigate away and its effects
 * run again when you come back, which must not reprint anything.
 *
 * `printing` is the layout to render in the print area; `active` is true only while its
 * print dialog is due, for page-size rules that must not leak into other prints.
 *
 * `direct` may print a layout itself, without the dialog, by returning a promise. The next
 * layout waits for it: an open print dialog freezes the page, and the printer with it.
 */
export function usePrintQueue<T>(ready: boolean, initial: T[] = [], direct?: (item: T) => Promise<void> | null) {
  const [queue, setQueue] = useState<{ items: T[]; printed: boolean; after?: Promise<unknown> } | null>(() => (initial.length ? { items: initial, printed: false } : null));

  const printDirect = useEffectEvent((item: T) => direct?.(item) ?? null);

  useEffect(() => {
    if (!queue || queue.printed || !ready) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const printNext = () => {
      let after: Promise<unknown> | undefined;
      try {
        const job = printDirect(queue.items[0]);
        if (job) after = job.catch((error: Error) => toast.error(error.message));
        else window.print();
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not print.");
      }
      setQueue(queue.items.length > 1 ? { items: queue.items.slice(1), printed: false, after } : { ...queue, printed: true });
    };
    void Promise.resolve(queue.after).then(() => {
      if (!cancelled) timer = setTimeout(printNext, 150);
    });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [queue, ready]);

  return {
    printing: queue?.items[0] ?? null,
    active: queue !== null && !queue.printed,
    print: (...items: T[]) => setQueue(items.length ? { items, printed: false } : null),
  };
}
