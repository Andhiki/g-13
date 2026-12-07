import { queryOptions } from "@tanstack/react-query";
import type { CourseStatus } from "@/server/courses/schemas";
import type { CourseId } from "@g13/domain/courses";
import { loadAdminCourses } from "@/server/courses/handler";
import { loadAdminCourseCurricula } from "@/server/curricula/handler";
import { loadAdminCourseLecturers } from "@/server/teaching/handler";
import {
  ADMIN_STALE_TIME,
  adminRefetchOnFocus,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminCoursesQuery = (offset = 0, status: CourseStatus = "active", query = "") =>
  queryOptions({
    queryKey: ["admin", "courses", offset, status, query],
    queryFn: () => loadAdminCourses({ data: { offset, status, query } }),
    staleTime: ADMIN_STALE_TIME,
    refetchOnWindowFocus: adminRefetchOnFocus,
    retry: false,
  });

export const adminCourseLecturersQuery = (courseId: CourseId) =>
  queryOptions({
    queryKey: ["admin", "courses", "lecturers", courseId],
    queryFn: () => loadAdminCourseLecturers({ data: { courseId } }),
    staleTime: ADMIN_STALE_TIME,
    retry: false,
  });

export const adminCourseCurriculaQuery = (courseId: CourseId) =>
  queryOptions({
    queryKey: ["admin", "courses", "curricula", courseId],
    queryFn: () => loadAdminCourseCurricula({ data: { courseId } }),
    staleTime: ADMIN_STALE_TIME,
    retry: false,
  });
