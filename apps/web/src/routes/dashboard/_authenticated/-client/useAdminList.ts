import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { QueryKey, UseQueryOptions } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { adminSearchMaxLength } from "@/server/admin/schemas";
import { ADMIN_PAGE_SIZE } from "@/server/admin/pagination";

type AdminListResult<Status extends string> = {
  rows: unknown[];
  hasRows: Record<Status, boolean>;
  hasNext: boolean;
};

/**
 * Client state for a dashboard list: the debounced search, the status tab, the
 * page, and the query that loads them. The committed search lives in the URL
 * as `q`. Changing the search or the tab returns to the first page. While a
 * search is debouncing, the list shows as pending rather than showing rows for
 * the previous search.
 */
export function useAdminList<
  Status extends string,
  Data extends AdminListResult<Status>,
  Key extends QueryKey,
>(
  initialStatus: NoInfer<Status>,
  listQuery: (
    offset: number,
    status: Status,
    urlQuery: string,
  ) => UseQueryOptions<Data, Error, Data, Key>,
  initialHasRows: Record<Status, boolean>,
) {
  const urlQuery = useSearch({ strict: false, select: (search) => search.q ?? "" });
  const navigate = useNavigate();
  const [query, setQuery] = useState(urlQuery);
  const [syncedUrlQuery, setSyncedUrlQuery] = useState(urlQuery);
  const [offset, setOffset] = useState(0);
  const [status, setStatusState] = useState<Status>(initialStatus);
  const nextUrlQuery = query.trim().slice(0, adminSearchMaxLength);
  const searchPending = nextUrlQuery !== urlQuery;

  // The URL can change without typing, such as a sidebar link that drops `q`.
  if (syncedUrlQuery !== urlQuery) {
    setSyncedUrlQuery(urlQuery);
    setOffset(0);
    if (nextUrlQuery !== urlQuery) setQuery(urlQuery);
  }

  useEffect(() => {
    if (nextUrlQuery === urlQuery) return;
    const timer = setTimeout(() => {
      void navigate({
        to: ".",
        search: (previous) => ({ ...previous, q: nextUrlQuery || undefined }),
        replace: true,
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [navigate, nextUrlQuery, urlQuery]);

  const result = useQuery(listQuery(offset, status, urlQuery));
  const rows = (searchPending ? [] : (result.data?.rows ?? [])) as Data["rows"];

  return {
    query,
    setQuery,
    urlQuery,
    searchPending,
    status,
    /** Switches tab and returns to the first page. */
    setStatus: (next: Status) => {
      setStatusState(next);
      setOffset(0);
    },
    result,
    hasRows: result.data?.hasRows ?? initialHasRows,
    listState: {
      isPending: searchPending || result.isPending,
      isError: !searchPending && result.isError,
    },
    rows,
    /** Props for `AdminListView`'s pagination, all but the label. */
    pagination: {
      count: rows.length,
      offset,
      hasNext: result.data?.hasNext ?? false,
      onPrevious: () => setOffset(Math.max(0, offset - ADMIN_PAGE_SIZE)),
      onNext: () => setOffset(offset + ADMIN_PAGE_SIZE),
    },
  };
}
