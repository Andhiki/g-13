import type { UseQueryResult } from "@tanstack/react-query";
import { loadAdminCourseOptions } from "@/server/courses/handler";
import { loadAdminLecturerOptions } from "@/server/lecturers/handler";
import { adminQueryOptions } from "./admin-query";

/** Every active catalog course, labelled for relation fields. */
export const adminCourseOptionsQuery = () =>
  adminQueryOptions(
    ["admin", "relation-options", "courses"] as const,
    () => loadAdminCourseOptions(),
    { select: (rows) => rows.map((row) => ({ id: row.id, label: row.nameId, detail: row.code })) },
  );

/** Every active lecturer, labelled for relation fields. */
export const adminLecturerOptionsQuery = () =>
  adminQueryOptions(
    ["admin", "relation-options", "lecturers"] as const,
    () => loadAdminLecturerOptions(),
    { select: (rows) => rows.map((row) => ({ id: row.id, label: row.name })) },
  );

/** Reloads whichever queries never loaded; undefined when none failed. */
export function retryFailedLoads(
  ...queries: Pick<UseQueryResult, "isLoadingError" | "refetch">[]
): (() => void) | undefined {
  const failed = queries.filter((query) => query.isLoadingError);
  if (failed.length === 0) return undefined;
  return () => {
    for (const query of failed) void query.refetch();
  };
}
