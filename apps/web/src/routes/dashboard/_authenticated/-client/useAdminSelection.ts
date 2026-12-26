import { useState } from "react";
import { useMediaQuery } from "@/ui/media-query";
import { desktopInspectorQuery } from "../-components/AdminInspector";
import { useAdminLayout } from "../-components/AdminLayoutContext";

export function useAdminSelection<Row extends { id: string }>(
  rows: readonly Row[],
  options?: {
    selectedId?: string | null;
    onSelectId?: (id: string) => void;
    initialMobileOpen?: boolean;
    fallback?: (rows: readonly Row[]) => Row | undefined;
    resolve?: (selectedId: string | null, rows: readonly Row[]) => Row | undefined;
    isPending?: boolean;
    isError?: boolean;
  },
) {
  const { detailsOpen, setDetailsOpen } = useAdminLayout();
  const isDesktop = useMediaQuery(desktopInspectorQuery, null) ?? true;
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(options?.initialMobileOpen ?? false);

  const selectedId = options?.selectedId !== undefined ? options.selectedId : internalSelectedId;
  const setSelectedId = (id: string | null) => {
    if (options?.selectedId === undefined) setInternalSelectedId(id);
    if (id !== null) options?.onSelectId?.(id);
  };

  const isPending = options?.isPending ?? false;
  const isError = options?.isError ?? false;
  const selected = options?.resolve
    ? options.resolve(selectedId, rows)
    : (rows.find((row) => row.id === selectedId) ??
      (options?.fallback ? options.fallback(rows) : rows[0]));
  const detailsVisible = detailsOpen && !isError && (isPending || !!selected);

  const select = (id: Row["id"]) => {
    setSelectedId(id);
    setDetailsOpen(true);
    setMobileDetailsOpen(!isDesktop);
  };

  return {
    selected,
    select,
    setSelectedId,
    setMobileDetailsOpen,
    /** Props for `AdminFilterBar`. */
    detailsToggle: {
      available: isPending || !!selected,
      visible: detailsVisible,
      onToggle: () => setDetailsOpen((open) => !open),
    },
    /** Props for `AdminListView`. */
    inspector: {
      detailsVisible,
      mobileDetailsOpen,
      onMobileDetailsOpenChange: setMobileDetailsOpen,
    },
  };
}
