import type { ComponentProps, ReactNode } from "react";
import { AdminSearchHighlightScope } from "../-client/search-highlight";
import { AdminInspectorLayout } from "./AdminInspector";
import { AdminPagination } from "./AdminPagination";
import { AdminTableHeader } from "./AdminTable";
import { DashboardEmptyState } from "./DashboardEmptyState";
import { DashboardPending } from "./DashboardPending";
import { LoadFailure } from "./LoadFailure";

export function AdminListView({
  inspectorTitle,
  detailsVisible,
  mobileDetailsOpen,
  onMobileDetailsOpenChange,
  details,
  isPending = false,
  isError = false,
  errorMessage = "",
  onRetry,
  listKey,
  pagination,
  banner,
  columns,
  header,
  isEmpty,
  emptyState,
  needle = "",
  children,
}: {
  inspectorTitle: string;
  detailsVisible: boolean;
  mobileDetailsOpen: boolean;
  onMobileDetailsOpenChange: (open: boolean) => void;
  details: ReactNode;
  isPending?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  /** Changes with the tab, search or page, so the new rows start at the top. */
  listKey?: string;
  pagination?: ComponentProps<typeof AdminPagination>;
  banner?: ReactNode;
  columns: string;
  header: ReactNode;
  isEmpty: boolean;
  emptyState: ComponentProps<typeof DashboardEmptyState>;
  needle?: string;
  children: ReactNode;
}) {
  return (
    <AdminInspectorLayout
      title={inspectorTitle}
      desktopOpen={detailsVisible}
      pending={isPending}
      mobileOpen={mobileDetailsOpen}
      onMobileOpenChange={onMobileDetailsOpenChange}
      details={!isPending && !isError && details}
    >
      {!isPending && !isError && pagination && <AdminPagination {...pagination} />}
      {!isPending && !isError && banner}
      <div
        key={listKey}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain bg-bg-white-0 ${isPending || isEmpty ? "flex flex-col" : ""}`}
      >
        {isError && onRetry ? (
          <div className="p-4">
            <LoadFailure message={errorMessage} onRetry={onRetry} />
          </div>
        ) : isPending ? (
          <DashboardPending />
        ) : (
          <>
            <AdminTableHeader columns={columns}>{header}</AdminTableHeader>
            {isEmpty && <DashboardEmptyState {...emptyState} />}
            <AdminSearchHighlightScope needle={needle}>{children}</AdminSearchHighlightScope>
          </>
        )}
      </div>
    </AdminInspectorLayout>
  );
}
