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
