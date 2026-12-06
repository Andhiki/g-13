import { queryOptions } from "@tanstack/react-query";
import { loadAdminCourseOptions } from "@/server/courses/handler";
import { loadAdminLecturerOptions } from "@/server/lecturers/handler";
import { ADMIN_STALE_TIME } from "./admin-query";

/** Every active catalog course, labelled for relation fields. */
export const adminCourseOptionsQuery = () =>
  queryOptions({
    queryKey: ["admin", "relation-options", "courses"],
    queryFn: () => loadAdminCourseOptions(),
    select: (rows) => rows.map((row) => ({ id: row.id, label: row.nameId, detail: row.code })),
    staleTime: ADMIN_STALE_TIME,
    retry: false,
  });

/** Every active lecturer, labelled for relation fields. */
export const adminLecturerOptionsQuery = () =>
  queryOptions({
    queryKey: ["admin", "relation-options", "lecturers"],
    queryFn: () => loadAdminLecturerOptions(),
    select: (rows) => rows.map((row) => ({ id: row.id, label: row.name })),
    staleTime: ADMIN_STALE_TIME,
    retry: false,
  });
