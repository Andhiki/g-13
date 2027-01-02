import { queryOptions } from "@tanstack/react-query";
import type { QueryKey } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";
import { failureCode } from "@/server/failure-code";

export const ADMIN_STALE_TIME = 60 * 1000;

export function adminQueryOptions<TData, TKey extends QueryKey, TSelect = TData>(
  queryKey: TKey,
  queryFn: () => Promise<TData>,
  options?: { select?: (data: TData) => TSelect },
) {
  return queryOptions({
    queryKey,
    queryFn,
    staleTime: ADMIN_STALE_TIME,
    retry: false,
    ...options,
  });
}

/**
 * For a list keyed by `[…, offset, status, query]`: paging keeps the current rows on screen until
 * the next page arrives, while another tab or search starts empty.
 */
export function holdRowsWhilePaging<Data extends { rows: unknown[] }>(status: string, query = "") {
  return (
    previous: Data | undefined,
    previousQuery: { queryKey: readonly unknown[] } | undefined,
  ) => {
    const [, , , previousStatus, previousSearch = ""] = previousQuery?.queryKey ?? [];
    return previousStatus === status && previousSearch === query && previous?.rows.length
      ? previous
      : undefined;
  };
}

export function createAdminListQuery<Status extends string, TData extends { rows: unknown[] }>(
  resource: string,
  defaultStatus: NoInfer<Status>,
  loader: (args: { data: { offset: number; status: Status; query: string } }) => Promise<TData>,
) {
  return (offset = 0, status: Status = defaultStatus, query = "") =>
    queryOptions({
      ...adminQueryOptions(["admin", resource, offset, status, query] as const, () =>
        loader({ data: { offset, status, query } }),
      ),
      placeholderData: holdRowsWhilePaging(status, query),
    });
}

/** Runs a dashboard route loader and redirects auth failures to login or the review queue. */
export async function loadAdminRoute<T>(
  load: () => Promise<T>,
  options?: {
    forbiddenTo?: "/dashboard/login" | "/dashboard/lecturer-reviews";
    onError?: (error: unknown) => void;
  },
): Promise<T> {
  try {
    return await load();
  } catch (error) {
    const code = failureCode(error);
    if (code === "UNAUTHENTICATED") throw redirect({ to: "/dashboard/login" });
    if (code === "FORBIDDEN") {
      throw redirect({ to: options?.forbiddenTo ?? "/dashboard/login" });
    }
    options?.onError?.(error);
    throw error;
  }
}
