import type { ReactNode } from "react";
import { Typography } from "@/ui/typography";
import { AdminSearchHighlightScope } from "../-client/search-highlight";
import { AdminInspectorLayout } from "./AdminInspector";
import { AdminPagination } from "./AdminPagination";
import { AdminTableHeader } from "./AdminTable";
import { DashboardEmptyState } from "./DashboardEmptyState";
import { DashboardPending } from "./DashboardPending";

export function AdminListView({
  inspectorTitle,
  detailsVisible,
  mobileDetailsOpen,
  onMobileDetailsOpenChange,
  details,
  isPending = false,
  isError = false,
  errorMessage,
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
  pagination?: {
    count: number;
    offset: number;
    label: string;
    hasNext: boolean;
    onPrevious: () => void;
    onNext: () => void;
  };
  banner?: ReactNode;
  columns: string;
  header: ReactNode;
  isEmpty: boolean;
  emptyState: {
    icon: ReactNode;
    title: string;
    description?: string;
    action?: ReactNode;
  };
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
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain bg-bg-white-0 ${isPending || isEmpty ? "flex flex-col" : ""}`}
      >
        {isError ? (
          <div className="p-4">
            <Typography role="alert">{errorMessage}</Typography>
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
