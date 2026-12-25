import type { CourseStatus } from "@/server/courses/schemas";
import type { CourseId } from "@g13/domain/courses";
import { loadAdminCourses } from "@/server/courses/handler";
import { loadAdminCourseCurricula } from "@/server/curricula/handler";
import { loadAdminCourseLecturers } from "@/server/teaching/handler";
import {
  adminQueryOptions,
  createAdminListQuery,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminCoursesQuery = createAdminListQuery<
  CourseStatus,
  Awaited<ReturnType<typeof loadAdminCourses>>
>("courses", "active", loadAdminCourses);

export const adminCourseLecturersQuery = (courseId: CourseId) =>
  adminQueryOptions(["admin", "courses", "lecturers", courseId] as const, () =>
    loadAdminCourseLecturers({ data: { courseId } }),
  );

export const adminCourseCurriculaQuery = (courseId: CourseId) =>
  adminQueryOptions(["admin", "courses", "curricula", courseId] as const, () =>
    loadAdminCourseCurricula({ data: { courseId } }),
  );
