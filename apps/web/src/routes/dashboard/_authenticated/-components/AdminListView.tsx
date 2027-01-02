import type { ComponentProps, ReactNode } from "react";
import { Typography } from "@/ui/typography";
import { AdminSearchHighlightScope } from "../-client/search-highlight";
import { AdminInspectorLayout } from "./AdminInspector";
import { AdminPagination } from "./AdminPagination";
import { AdminTableHeader } from "./AdminTable";
import { DashboardEmptyState } from "./DashboardEmptyState";
import { DashboardPending } from "./DashboardPending";

export function AdminListView({
  inspectorTitle,
  isDetailsVisible,
  isMobileDetailsOpen,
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
  searchTerm = "",
  children,
}: {
  inspectorTitle: string;
  isDetailsVisible: boolean;
  isMobileDetailsOpen: boolean;
  onMobileDetailsOpenChange: (open: boolean) => void;
  details: ReactNode;
  isPending?: boolean;
  isError?: boolean;
  errorMessage?: string;
  pagination?: ComponentProps<typeof AdminPagination>;
  banner?: ReactNode;
  columns: string;
  header: ReactNode;
  isEmpty: boolean;
  emptyState: ComponentProps<typeof DashboardEmptyState>;
  searchTerm?: string;
  children: ReactNode;
}) {
  return (
    <AdminInspectorLayout
      title={inspectorTitle}
      desktopOpen={isDetailsVisible}
      pending={isPending}
      mobileOpen={isMobileDetailsOpen}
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
            <AdminSearchHighlightScope searchTerm={searchTerm}>
              {children}
            </AdminSearchHighlightScope>
          </>
        )}
      </div>
    </AdminInspectorLayout>
  );
}
