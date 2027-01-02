import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { QueryKey, UseQueryOptions } from "@tanstack/react-query";
import { useAdminSelection } from "./useAdminSelection";

/**
 * `useAdminSelection` for a list that a URL can open at one record, such as from a
 * notification. A linked record outside the loaded page is loaded on its own, never replaced
 * by an unrelated row the moderator might act on by mistake.
 */
export function useLinkedSelection<
  Row extends { id: string },
  Found extends Row | null,
  Key extends QueryKey,
>({
  linkedId,
  rows,
  listState,
  recordQuery,
  fallback = (candidates) => candidates[0],
}: {
  linkedId: string | undefined;
  rows: readonly Row[];
  listState: { isPending: boolean; isError: boolean; listKey: string };
  recordQuery: (id: string) => UseQueryOptions<Found, Error, Found, Key>;
  /** The row to show when nothing is selected. */
  fallback?: (rows: readonly Row[]) => Row | undefined;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(linkedId ?? null);
  const [syncedLinkId, setSyncedLinkId] = useState(linkedId);
  const linkedOffPage =
    selectedId !== null &&
    selectedId === linkedId &&
    !listState.isPending &&
    !listState.isError &&
    !rows.some((row) => row.id === selectedId);
  const linkedRecord = useQuery({ ...recordQuery(selectedId ?? ""), enabled: linkedOffPage });
  const selection = useAdminSelection(rows, {
    selectedId,
    onSelectId: setSelectedId,
    initialMobileOpen: !!linkedId,
    resolve: (id, candidates) =>
      linkedOffPage
        ? (linkedRecord.data ?? undefined)
        : (candidates.find((row) => row.id === id) ?? fallback(candidates)),
    ...listState,
    // A linked record that leaves the page is loaded on its own instead.
    listKey: selectedId === linkedId ? undefined : listState.listKey,
  });

  if (syncedLinkId !== linkedId) {
    setSyncedLinkId(linkedId);
    selection.setMobileDetailsOpen(!!linkedId);
    setSelectedId(linkedId ?? null);
  }

  return {
    ...selection,
    clearSelection: () => setSelectedId(null),
    /** When the selected record was loaded, if it is a linked one from outside the page. */
    offPageLoadedAt: linkedOffPage ? linkedRecord.dataUpdatedAt : undefined,
  };
}
