import { queryOptions } from "@tanstack/react-query";
import type { LecturerStatus } from "@/server/lecturers/schemas";
import type { LecturerId } from "@g13/domain/lecturers";
import { loadAdminLecturers } from "@/server/lecturers/handler";
import { loadAdminLecturerCourses } from "@/server/teaching/handler";
import {
  ADMIN_STALE_TIME,
  adminRefetchOnFocus,
} from "@/routes/dashboard/_authenticated/-client/admin-query";

export const adminLecturersQuery = (offset = 0, status: LecturerStatus = "active", query = "") =>
  queryOptions({
    queryKey: ["admin", "lecturers", offset, status, query],
    queryFn: () => loadAdminLecturers({ data: { offset, status, query } }),
    staleTime: ADMIN_STALE_TIME,
    refetchOnWindowFocus: adminRefetchOnFocus,
    retry: false,
  });

export const adminLecturerCoursesQuery = (lecturerId: LecturerId) =>
  queryOptions({
    queryKey: ["admin", "lecturers", "courses", lecturerId],
    queryFn: () => loadAdminLecturerCourses({ data: { lecturerId } }),
    staleTime: ADMIN_STALE_TIME,
    retry: false,
  });
