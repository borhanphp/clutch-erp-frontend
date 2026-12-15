"use client";

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
  type UseQueryOptions,
} from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useState } from "react";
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
