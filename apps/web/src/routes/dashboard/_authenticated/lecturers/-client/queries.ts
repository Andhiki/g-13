import type { LecturerStatus } from "@/server/lecturers/schemas";
import type { LecturerId } from "@g13/domain/lecturers";
import { loadAdminLecturers } from "@/server/lecturers/handler";
import { loadAdminLecturerCourses } from "@/server/teaching/handler";
import {
  adminQueryOptions,
  createAdminListQuery,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminLecturersQuery = createAdminListQuery<
  LecturerStatus,
  Awaited<ReturnType<typeof loadAdminLecturers>>
>("lecturers", "active", loadAdminLecturers);

export const adminLecturerCoursesQuery = (lecturerId: LecturerId) =>
  adminQueryOptions(["admin", "lecturers", "courses", lecturerId] as const, () =>
    loadAdminLecturerCourses({ data: { lecturerId } }),
  );
