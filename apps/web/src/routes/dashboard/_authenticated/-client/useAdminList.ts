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
 * page, and the query that loads them. The committed search and the tab live in
 * the URL as `q` and `status`. Changing the search or the tab returns to the first page. While a
 * search is debouncing, the list shows as pending rather than showing rows for
 * the previous search.
 */
export function useAdminList<
  Status extends string,
  Data extends AdminListResult<Status>,
  Key extends QueryKey,
>(
  statuses: readonly Status[],
  defaultStatus: NoInfer<Status>,
  listQuery: (
    offset: number,
    status: Status,
    needle: string,
  ) => UseQueryOptions<Data, Error, Data, Key>,
  initialHasRows: Record<Status, boolean>,
) {
  const needle = useSearch({ strict: false, select: (search) => search.q ?? "" });
  const statusParam = useSearch({ strict: false, select: (search) => search.status });
  const status = statuses.find((value) => value === statusParam) ?? defaultStatus;
  const navigate = useNavigate();
  const [query, setQuery] = useState(needle);
  const [syncedNeedle, setSyncedNeedle] = useState(needle);
  const [syncedStatus, setSyncedStatus] = useState(status);
  const [offset, setOffset] = useState(0);
  const [heldOffset, setHeldOffset] = useState(0);
  const nextNeedle = query.trim().slice(0, adminSearchMaxLength);
  const searchPending = nextNeedle !== needle;

  // The URL can change without typing, such as a sidebar link that drops `q`.
  if (syncedNeedle !== needle) {
    setSyncedNeedle(needle);
    setOffset(0);
    if (nextNeedle !== needle) setQuery(needle);
  }

  if (syncedStatus !== status) {
    setSyncedStatus(status);
    setOffset(0);
  }

  useEffect(() => {
    if (nextNeedle === needle) return;
    const timer = setTimeout(() => {
      void navigate({
        to: ".",
        search: (previous) => ({ ...previous, q: nextNeedle || undefined }),
        replace: true,
      });
    }, 200);
    return () => clearTimeout(timer);
  }, [navigate, nextNeedle, needle]);

  const result = useQuery(listQuery(offset, status, needle));
  const rows = (searchPending ? [] : (result.data?.rows ?? [])) as Data["rows"];
  // The page on screen, which trails `offset` while the next page loads.
  const shownOffset = result.isPlaceholderData ? heldOffset : offset;
  if (result.isSuccess && heldOffset !== shownOffset) setHeldOffset(shownOffset);

  // Moderating the last row of the last page leaves an empty page behind it.
  const emptyPage =
    offset > 0 && result.isSuccess && !result.isPlaceholderData && result.data.rows.length === 0;
  if (emptyPage && !result.isFetching) setOffset(offset - ADMIN_PAGE_SIZE);

  // A failed page, or an emptied one still in the cache, may have rows by now.
  const reloading = result.isFetching && (result.isError || emptyPage);

  return {
    query,
    setQuery,
    needle,
    searchPending,
    status,
    /** Switches tab, returns to the first page, and drops a linked record from the URL. */
    setStatus: (next: Status) => {
      if (next === status) setOffset(0);
      void navigate({
        to: ".",
        search: ({ q }) => ({ q, status: next === defaultStatus ? undefined : next }),
        replace: true,
      });
    },
    result,
    /** When the rows on screen were loaded. */
    loadedAt: result.dataUpdatedAt,
    hasRows: result.data?.hasRows ?? initialHasRows,
    /** Props for the selection hooks and `AdminListView`. */
    listState: {
      isPending: searchPending || result.isPending || reloading,
      isError: !searchPending && result.isError && !reloading,
      onRetry: () => void result.refetch(),
      /** Names the tab, search and page the rows belong to. */
      listKey: `${status}/${shownOffset}/${needle}`,
    },
    rows,
    /** Props for `AdminListView`'s pagination, all but the label. */
    pagination: {
      count: rows.length,
      offset: shownOffset,
      hasNext: result.data?.hasNext ?? false,
      onPrevious: () => setOffset(Math.max(0, shownOffset - ADMIN_PAGE_SIZE)),
      onNext: () => setOffset(shownOffset + ADMIN_PAGE_SIZE),
    },
  };
}
